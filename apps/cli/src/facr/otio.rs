//! Minimal OpenTimelineIO (OTIO) JSON import.
//!
//! OTIO is the modern timeline interchange format. Like the EDL importer, this
//! turns a timeline into a list of [`EdlEvent`] cuts (reel = clip name, frame
//! in/out from the clip's `source_range`), which
//! [`super::edl::build_manifest_from_edl`] then slices from the source clip's
//! already-stored frames — a Case-A edit at zero new storage.
//!
//! Scope (v1): the first Video track's `Clip` children with a `source_range`.
//! Gaps, transitions, effects, nested stacks, and non-video tracks are ignored.

use anyhow::{bail, Context, Result};
use serde_json::Value;

use super::edl::EdlEvent;

fn schema_is(node: &Value, prefix: &str) -> bool {
    node.get("OTIO_SCHEMA")
        .and_then(|s| s.as_str())
        .map(|s| s.starts_with(prefix))
        .unwrap_or(false)
}

/// Exact rational representation preserving the original IEEE-754 `f64` bits.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct RationalTimeExact {
    pub num:        i128,
    pub den:        u64,
    pub value_bits: u64,
    pub rate_bits:  u64,
}

impl RationalTimeExact {
    fn from_value_rate(value: f64, rate: f64) -> Result<Self> {
        if !value.is_finite() {
            bail!("OTIO RationalTime value must be finite, got {value}");
        }
        if !rate.is_finite() || rate <= 0.0 {
            bail!("OTIO RationalTime rate must be finite and positive, got {rate}");
        }
        let (num, den) = to_rational_frames(value, rate);
        Ok(Self { num, den, value_bits: value.to_bits(), rate_bits: rate.to_bits() })
    }

    pub fn original_value(self) -> f64 {
        f64::from_bits(self.value_bits)
    }

    pub fn original_rate(self) -> f64 {
        f64::from_bits(self.rate_bits)
    }

    pub fn rounded_frames(self) -> i64 {
        ((self.num as f64) / (self.den as f64)).round() as i64
    }
}

fn gcd_u128(mut a: u128, mut b: u128) -> u128 {
    while b != 0 {
        let t = a % b;
        a = b;
        b = t;
    }
    a.max(1)
}

fn to_rational_frames(value: f64, rate: f64) -> (i128, u64) {
    // Preserve NTSC drop-frame/fractional denominators when matching standard
    // rates.
    for (approx, num_r, den_r) in [
        (23.976_023_976_023_978, 24000i128, 1001i128),
        (29.970_029_970_029_97, 30000i128, 1001i128),
        (59.940_059_940_059_94, 60000i128, 1001i128),
    ] {
        if (rate - approx).abs() < 0.005 {
            let scaled = (value * 1_000_000.0).round() as i128;
            let g = gcd_u128(scaled.unsigned_abs(), 1_000_000);
            let _ = (num_r, den_r);
            return (scaled / g as i128, (1_000_000 / g) as u64);
        }
    }
    const SCALE: i128 = 1_000_000;
    let scaled = (value * SCALE as f64).round() as i128;
    let g = gcd_u128(scaled.unsigned_abs(), SCALE as u128);
    (scaled / g as i128, (SCALE as u128 / g) as u64)
}

/// Structured diagnostic emitted for skipped, downgraded, or rescaled OTIO
/// items.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OtioDiagnostic {
    pub path:   String,
    pub schema: String,
    pub reason: String,
}

/// One parsed OTIO track with its cut events and kind.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OtioTrack {
    pub name:    String,
    pub kind:    String,
    pub enabled: bool,
    pub events:  Vec<EdlEvent>,
}

/// Full multi-track OTIO parse result with explicit diagnostics.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OtioTimelineReport {
    pub tracks:      Vec<OtioTrack>,
    pub diagnostics: Vec<OtioDiagnostic>,
}

fn parse_rational_node(node: &Value) -> Result<RationalTimeExact> {
    let value = node
        .get("value")
        .and_then(|v| v.as_f64())
        .context("OTIO RationalTime missing numeric value")?;
    let rate = match node.get("rate") {
        Some(r) => r
            .as_f64()
            .context("OTIO RationalTime rate must be numeric")?,
        None => 1.0,
    };
    RationalTimeExact::from_value_rate(value, rate)
}

/// Parse an OTIO timeline JSON returning every track and explicit diagnostics.
pub fn parse_otio_detailed(json: &str) -> Result<OtioTimelineReport> {
    let root: Value = serde_json::from_str(json).context("invalid OTIO JSON")?;
    let raw_tracks = root
        .get("tracks")
        .and_then(|t| t.get("children"))
        .and_then(|c| c.as_array())
        .context("OTIO timeline has no tracks")?;

    let mut tracks = Vec::new();
    let mut diagnostics = Vec::new();

    for (ti, track) in raw_tracks.iter().enumerate() {
        let schema = track
            .get("OTIO_SCHEMA")
            .and_then(|s| s.as_str())
            .unwrap_or("Track");
        let name = track
            .get("name")
            .and_then(|n| n.as_str())
            .unwrap_or("")
            .to_string();
        let kind = track
            .get("kind")
            .and_then(|k| k.as_str())
            .unwrap_or("Video")
            .to_string();
        let enabled = track
            .get("enabled")
            .and_then(|e| e.as_bool())
            .unwrap_or(true);
        if !enabled {
            diagnostics.push(OtioDiagnostic {
                path:   format!("tracks[{ti}]"),
                schema: schema.to_string(),
                reason: "disabled_track".to_string(),
            });
        }
        if kind != "Video" && kind != "Audio" {
            diagnostics.push(OtioDiagnostic {
                path:   format!("tracks[{ti}]"),
                schema: schema.to_string(),
                reason: format!("unsupported_track_kind:{kind}"),
            });
        }
        for field in ["effects", "markers"] {
            if track
                .get(field)
                .and_then(|v| v.as_array())
                .is_some_and(|a| !a.is_empty())
            {
                diagnostics.push(OtioDiagnostic {
                    path:   format!("tracks[{ti}].{field}"),
                    schema: schema.to_string(),
                    reason: "passthrough_only".to_string(),
                });
            }
        }
        let Some(children) = track.get("children").and_then(|c| c.as_array()) else {
            diagnostics.push(OtioDiagnostic {
                path:   format!("tracks[{ti}]"),
                schema: schema.to_string(),
                reason: "missing_children".to_string(),
            });
            continue;
        };

        let mut events = Vec::new();
        for (ci, child) in children.iter().enumerate() {
            let child_schema = child
                .get("OTIO_SCHEMA")
                .and_then(|s| s.as_str())
                .unwrap_or("Unknown");
            if !schema_is(child, "Clip") {
                diagnostics.push(OtioDiagnostic {
                    path:   format!("tracks[{ti}].children[{ci}]"),
                    schema: child_schema.to_string(),
                    reason: "passthrough_only".to_string(),
                });
                continue;
            }
            let reel = child
                .get("name")
                .and_then(|n| n.as_str())
                .unwrap_or("CLIP")
                .to_string();
            let Some(range) = child.get("source_range") else {
                diagnostics.push(OtioDiagnostic {
                    path:   format!("tracks[{ti}].children[{ci}]"),
                    schema: child_schema.to_string(),
                    reason: "missing_source_range".to_string(),
                });
                continue;
            };
            let start = match range.get("start_time") {
                Some(node) => parse_rational_node(node)?,
                None => RationalTimeExact::from_value_rate(0.0, 1.0)?,
            };
            let Some(dur_node) = range.get("duration") else {
                diagnostics.push(OtioDiagnostic {
                    path:   format!("tracks[{ti}].children[{ci}]"),
                    schema: child_schema.to_string(),
                    reason: "missing_duration".to_string(),
                });
                continue;
            };
            let dur = parse_rational_node(dur_node)?;
            let dur_frames = if start.rate_bits != dur.rate_bits {
                let rescaled = dur.original_value() * (start.original_rate() / dur.original_rate());
                diagnostics.push(OtioDiagnostic {
                    path:   format!("tracks[{ti}].children[{ci}].source_range.duration"),
                    schema: "RationalTime".to_string(),
                    reason: format!(
                        "rate_rescaled:{}->{}",
                        dur.original_rate(),
                        start.original_rate()
                    ),
                });
                rescaled.round() as i64
            } else {
                dur.rounded_frames()
            };
            if dur_frames <= 0 {
                continue;
            }
            let src_in = start.rounded_frames().max(0) as u64;
            let src_out = src_in + dur_frames as u64;
            events.push(EdlEvent { reel, src_in, src_out });
        }
        tracks.push(OtioTrack { name, kind, enabled, events });
    }
    Ok(OtioTimelineReport { tracks, diagnostics })
}

/// Parse an OTIO timeline JSON into cut events from the primary video track.
pub fn parse_otio(json: &str) -> Result<Vec<EdlEvent>> {
    let report = parse_otio_detailed(json)?;
    let events = report
        .tracks
        .iter()
        .find(|t| t.kind == "Video")
        .or_else(|| report.tracks.first())
        .context("OTIO has no usable track")?
        .events
        .clone();

    if events.is_empty() {
        bail!("no usable clips found in OTIO timeline");
    }
    Ok(events)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_minimal_otio_timeline() {
        let otio = r#"{
          "OTIO_SCHEMA": "Timeline.1",
          "tracks": {
            "OTIO_SCHEMA": "Stack.1",
            "children": [
              {
                "OTIO_SCHEMA": "Track.1",
                "kind": "Video",
                "children": [
                  {
                    "OTIO_SCHEMA": "Clip.1",
                    "name": "shotA",
                    "source_range": {
                      "OTIO_SCHEMA": "TimeRange.1",
                      "start_time": { "OTIO_SCHEMA": "RationalTime.1", "value": 10, "rate": 24 },
                      "duration":   { "OTIO_SCHEMA": "RationalTime.1", "value": 30, "rate": 24 }
                    }
                  },
                  { "OTIO_SCHEMA": "Gap.1", "name": "gap", "source_range": null },
                  {
                    "OTIO_SCHEMA": "Clip.1",
                    "name": "shotB",
                    "source_range": {
                      "OTIO_SCHEMA": "TimeRange.1",
                      "start_time": { "OTIO_SCHEMA": "RationalTime.1", "value": 100, "rate": 24 },
                      "duration":   { "OTIO_SCHEMA": "RationalTime.1", "value": 5, "rate": 24 }
                    }
                  }
                ]
              }
            ]
          }
        }"#;

        let events = parse_otio(otio).unwrap();
        assert_eq!(events.len(), 2, "two clips (gap skipped)");
        assert_eq!(events[0], EdlEvent { reel: "shotA".into(), src_in: 10, src_out: 40 });
        assert_eq!(events[1], EdlEvent { reel: "shotB".into(), src_in: 100, src_out: 105 });
    }

    #[test]
    fn detailed_parse_reports_diagnostics_multi_track_and_rejects_bad_rates() {
        let otio = r#"{
          "OTIO_SCHEMA": "Timeline.1",
          "tracks": {
            "OTIO_SCHEMA": "Stack.1",
            "children": [
              {
                "OTIO_SCHEMA": "Track.1",
                "name": "V1",
                "kind": "Video",
                "children": [
                  { "OTIO_SCHEMA": "Gap.1", "name": "gap", "source_range": null },
                  {
                    "OTIO_SCHEMA": "Clip.1",
                    "name": "ntsc",
                    "source_range": {
                      "OTIO_SCHEMA": "TimeRange.1",
                      "start_time": { "OTIO_SCHEMA": "RationalTime.1", "value": 10, "rate": 24 },
                      "duration":   { "OTIO_SCHEMA": "RationalTime.1", "value": 60, "rate": 48 }
                    }
                  }
                ]
              },
              { "OTIO_SCHEMA": "Track.1", "name": "A1", "kind": "Audio", "children": [] }
            ]
          }
        }"#;
        let report = parse_otio_detailed(otio).unwrap();
        assert_eq!(report.tracks.len(), 2);
        assert_eq!(
            report.tracks[0].events[0],
            EdlEvent { reel: "ntsc".into(), src_in: 10, src_out: 40 }
        );
        assert!(report.diagnostics.iter().any(|d| d.schema == "Gap.1"));
        assert!(report
            .diagnostics
            .iter()
            .any(|d| d.reason.starts_with("rate_rescaled:")));

        let exact = RationalTimeExact::from_value_rate(29.97, 29.97).unwrap();
        assert_eq!(exact.original_value().to_bits(), 29.97_f64.to_bits());
        assert!(RationalTimeExact::from_value_rate(1.0, 0.0).is_err());
        assert!(RationalTimeExact::from_value_rate(1.0, -24.0).is_err());
        assert!(RationalTimeExact::from_value_rate(f64::NAN, 24.0).is_err());
    }
}
