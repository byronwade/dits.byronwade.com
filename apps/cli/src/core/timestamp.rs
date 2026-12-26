//! UTC timestamps for existing Dits objects. See ADR 0016.
//!
//! The JSON writer uses Z. Both commit digests use +00:00. Neither spelling
//! may depend on a date library's default fractional-second precision.

use std::{fmt, str::FromStr, sync::LazyLock};

use regex::Regex;
use serde::{Deserialize, Deserializer, Serialize, Serializer};
use time::{Date, SignedDuration, Time, UtcDateTime};

/// A UTC instant with the precision and ordering of the original Dits writer.
#[derive(Clone, Copy, Debug, Eq, Hash, Ord, PartialEq, PartialOrd)]
pub struct UtcTimestamp {
    // Whole seconds only. For a leap second the base is :59 and the fraction
    // is in [1s, 2s), so derived ordering also places :60 after :59.999999999.
    whole: UtcDateTime,
    nanos: u32,
}

const BILLION: u32 = 1_000_000_000;
const YEARS: std::ops::RangeInclusive<i32> = -262_143..=262_142;

impl UtcTimestamp {
    /// Read the system UTC clock with nanosecond precision.
    pub fn now() -> Self {
        let now = UtcDateTime::now();
        Self {
            whole: now.replace_nanosecond(0).expect("zero is a valid fraction"),
            nanos: now.nanosecond(),
        }
    }

    /// Convert a non-negative seconds counter from telemetry or the audit log.
    pub fn from_unix_seconds(seconds: u64) -> Option<Self> {
        let whole = UtcDateTime::from_unix_timestamp(seconds.try_into().ok()?).ok()?;
        YEARS
            .contains(&whole.year())
            .then_some(Self { whole, nanos: 0 })
    }

    fn year(self) -> String {
        let year = self.whole.year();
        if (0..=9999).contains(&year) {
            format!("{year:04}")
        } else {
            format!("{year:+05}")
        }
    }

    /// Calendar date used by blame and local history.
    pub fn date(self) -> String {
        format!("{}-{:02}-{:02}", self.year(), self.whole.month() as u8, self.whole.day())
    }

    fn clock(self) -> String {
        let (hour, minute, second) = self.whole.as_hms();
        let second = u32::from(second) + self.nanos / BILLION;
        format!("{hour:02}:{minute:02}:{second:02}")
    }

    fn fraction(self) -> String {
        let ns = self.nanos % BILLION;
        if ns == 0 {
            String::new()
        } else if ns.is_multiple_of(1_000_000) {
            format!(".{:03}", ns / 1_000_000)
        } else if ns.is_multiple_of(1000) {
            format!(".{:06}", ns / 1000)
        } else {
            format!(".{ns:09}")
        }
    }

    /// Exact UTC text bound by both the original and v2 commit identities.
    pub fn to_rfc3339(self) -> String {
        format!("{}T{}{}+00:00", self.date(), self.clock(), self.fraction())
    }

    /// UTC representation shared by persistent JSON and audit event text.
    pub(crate) fn storage_text(self) -> String {
        format!("{}T{}{}Z", self.date(), self.clock(), self.fraction())
    }

    /// Human-readable date in log and show.
    pub fn log_date(self) -> String {
        format!(
            "{:.3} {:.3} {:02} {} {} +0000",
            self.whole.weekday(),
            self.whole.month(),
            self.whole.day(),
            self.clock(),
            self.year()
        )
    }

    /// UTC date and time to the minute, for stash lists.
    pub fn minute_label(self) -> String {
        format!("{} {:02}:{:02}", self.date(), self.whole.hour(), self.whole.minute())
    }

    /// UTC date and time to the second, for metadata and status output.
    pub fn second_label(self) -> String {
        format!("{} {}", self.date(), self.clock())
    }

    /// CLI label for a seconds counter. Reject overflow before conversion.
    pub fn counter_label(seconds: u64) -> String {
        Self::from_unix_seconds(seconds)
            .map(|t| format!("{} UTC", t.second_label()))
            .unwrap_or_else(|| "unknown".to_owned())
    }
}

impl fmt::Display for UtcTimestamp {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}{} UTC", self.second_label(), self.fraction())
    }
}

impl Serialize for UtcTimestamp {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.storage_text())
    }
}

impl<'de> Deserialize<'de> for UtcTimestamp {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let text = String::deserialize(deserializer)?;
        text.parse().map_err(serde::de::Error::custom)
    }
}

impl FromStr for UtcTimestamp {
    type Err = &'static str;

    fn from_str(text: &str) -> Result<Self, Self::Err> {
        // A generic RFC 3339 decoder can collapse :60, drop precision or
        // reject signed years. Parse only the bounded Dits spelling here,
        // delegating calendar, clock and UTC arithmetic to time.
        const INVALID: &str = "invalid Dits timestamp";
        static STAMP: LazyLock<Regex> = LazyLock::new(|| {
            Regex::new(concat!(
                r"^([0-9]{4}|[+-][0-9]{4,6})-([0-9]{2})-([0-9]{2})[Tt ]",
                r"([0-9]{2}):([0-9]{2}):([0-9]{2})(?:\.([0-9]{1,9}))?",
                r"(?:[Zz]|([+-])([0-9]{2}):([0-9]{2}))$"
            ))
            .expect("static timestamp grammar")
        });
        if text.len() > 38 {
            return Err(INVALID);
        }
        let parts = STAMP.captures(text).ok_or(INVALID)?;
        let number = |i: usize| parts[i].parse::<u8>().map_err(|_| INVALID);
        let year = parts[1].parse::<i32>().map_err(|_| INVALID)?;
        let month = number(2)?.try_into().map_err(|_| INVALID)?;
        let date = Date::from_calendar_date(year, month, number(3)?).map_err(|_| INVALID)?;
        let second = number(6)?;
        let leap = second == 60;
        let time = Time::from_hms(number(4)?, number(5)?, if leap { 59 } else { second })
            .map_err(|_| INVALID)?;
        let mut whole = UtcDateTime::new(date, time);
        if let Some(sign) = parts.get(8) {
            let (hour, minute) = (number(9)?, number(10)?);
            if hour > 23 || minute > 59 {
                return Err(INVALID);
            }
            let direction = if sign.as_str() == "-" { -1 } else { 1 };
            let minutes = direction * (60 * i64::from(hour) + i64::from(minute));
            whole = whole
                .checked_sub(SignedDuration::minutes(minutes))
                .ok_or(INVALID)?;
        }
        if !YEARS.contains(&whole.year()) {
            return Err(INVALID);
        }
        let mut nanos = if leap { BILLION } else { 0 };
        if let Some(digits) = parts.get(7) {
            let fraction = digits.as_str().parse::<u32>().map_err(|_| INVALID)?;
            nanos += fraction * 10_u32.pow(9 - digits.len() as u32);
        }
        Ok(Self { whole, nanos })
    }
}

#[cfg(test)]
mod tests {
    use super::UtcTimestamp;

    #[test]
    fn timestamp_handles_leap_order_and_epoch_counters() {
        let last = "2016-12-31T23:59:59.999999999Z"
            .parse::<UtcTimestamp>()
            .unwrap();
        let leap = "2017-01-01T00:59:60+01:00".parse::<UtcTimestamp>().unwrap();
        let next = UtcTimestamp::from_unix_seconds(1_483_228_800).unwrap();
        assert!(last < leap && leap < next);
        assert_eq!(leap.storage_text(), "2016-12-31T23:59:60Z");
        assert_eq!(next.minute_label(), "2017-01-01 00:00");
        assert_eq!(next.second_label(), "2017-01-01 00:00:00");
        assert_eq!(UtcTimestamp::counter_label(0), "1970-01-01 00:00:00 UTC");
        assert_eq!(UtcTimestamp::counter_label(u64::MAX), "unknown");
    }

    #[test]
    fn timestamp_rejects_malformed_and_out_of_range_inputs() {
        for invalid in [
            "",
            "2024-02-29",
            "2023-02-29T12:34:56Z",
            "2024-02-29T24:00:00Z",
            "2024-02-29T23:60:00Z",
            "2024-02-29T23:59:61Z",
            "2024-02-29T23:59:59.Z",
            "2024-02-29T23:59:59.0000000001Z",
            "2024-02-29T23:59:59",
            "2024-02-29T23:59:59+24:00",
            "2024-02-29T23:59:59-07:60",
            "2024-02-29T23:59:59Z\n",
            "-262143-01-01T00:00:00+00:01",
            "+262142-12-31T23:59:59-00:01",
            "+262143-01-01T00:00:00Z",
            "-262144-12-31T23:59:59Z",
            "+1000000-01-01T00:00:00Z",
            "２０２６-12-25T00:00:00Z",
        ] {
            assert!(invalid.parse::<UtcTimestamp>().is_err(), "{invalid:?}");
        }
        for json in ["0", "[]", "null", "false", "{}", "\"2026\""] {
            assert!(serde_json::from_str::<UtcTimestamp>(json).is_err(), "{json}");
        }
    }
}
