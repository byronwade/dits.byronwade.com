//! NLE project file parsers.
//!
//! Parsers for extracting media references from various NLE project files:
//! - Premiere Pro (.prproj) - Gzipped XML
//! - DaVinci Resolve (.drp) - Zip containing XML
//! - Final Cut Pro (.fcpxml) - Plain XML
//! - After Effects (.aep) - Binary with embedded paths

use std::{
    collections::HashSet,
    fs::File,
    io::{BufReader, Read},
    path::{Component, Path, PathBuf},
};

use flate2::read::GzDecoder;
use quick_xml::{
    events::{BytesRef, Event},
    Reader, XmlVersion,
};
use regex::Regex;
use thiserror::Error;
use zip::ZipArchive;

/// Maximum decompressed XML bytes accepted from `.prproj`, `.drp`, or `.fcpxml`
/// project files (matches `MAX_BLOB_PAYLOAD` = 64 MiB).
pub const MAX_XML_BYTES: u64 = 64 * 1024 * 1024;

/// Maximum binary bytes accepted when scanning `.aep` project files (64 MiB).
pub const MAX_AEP_BYTES: u64 = 64 * 1024 * 1024;

/// Parser errors.
#[derive(Debug, Error)]
pub enum ParseError {
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),

    #[error("XML parse error: {0}")]
    Xml(String),

    #[error("Zip error: {0}")]
    Zip(#[from] zip::result::ZipError),

    #[error("Unsupported project type: {0}")]
    UnsupportedType(String),

    #[error("Invalid project file: {0}")]
    InvalidProject(String),

    #[error("Project payload exceeds limit of {limit} bytes")]
    TooLarge { limit: u64 },
}

fn read_bounded_bytes(reader: impl Read, limit: u64) -> Result<Vec<u8>, ParseError> {
    let mut buf = Vec::new();
    reader.take(limit.saturating_add(1)).read_to_end(&mut buf)?;
    if buf.len() as u64 > limit {
        return Err(ParseError::TooLarge { limit });
    }
    Ok(buf)
}

fn read_bounded_string(reader: impl Read, limit: u64) -> Result<String, ParseError> {
    let bytes = read_bounded_bytes(reader, limit)?;
    String::from_utf8(bytes).map_err(|e| ParseError::InvalidProject(format!("invalid UTF-8: {e}")))
}

/// Return true if a raw path string uses a Windows UNC prefix (`\\server\...`),
/// network slash prefix (`//server/...`), or a non-localhost `file://` host.
pub(crate) fn is_unc_or_network_path(raw: &str) -> bool {
    let trimmed = raw.trim();
    if trimmed.starts_with(r"\\") || trimmed.starts_with("//") {
        // Guard against `file://` (checked below) and plain POSIX double-slash
        // network paths.
        if !trimmed.starts_with("file://") {
            return true;
        }
    }
    if let Some(rest) = trimmed
        .strip_prefix("file://")
        .or_else(|| trimmed.strip_prefix("FILE://"))
    {
        if rest.starts_with('/') {
            return false;
        }
        let authority = rest.split('/').next().unwrap_or("");
        return !authority.is_empty() && !authority.eq_ignore_ascii_case("localhost");
    }
    false
}

/// Resolve `.` and `..` components purely lexically without touching the
/// filesystem, preventing `..` traversal bypasses before containment checks.
pub(crate) fn lexically_normalize(path: &Path) -> PathBuf {
    let mut out = PathBuf::new();
    let mut has_root_or_prefix = false;
    for comp in path.components() {
        match comp {
            Component::Prefix(p) => {
                has_root_or_prefix = true;
                out.push(p.as_os_str());
            },
            Component::RootDir => {
                has_root_or_prefix = true;
                out.push(comp.as_os_str());
            },
            Component::CurDir => {},
            Component::ParentDir => {
                if !out.pop() {
                    if !has_root_or_prefix {
                        out.push(comp.as_os_str());
                    }
                } else if has_root_or_prefix && out.as_os_str().is_empty() {
                    out.push(Component::RootDir.as_os_str());
                }
            },
            Component::Normal(name) => out.push(name),
        }
    }
    out
}

/// Type of NLE project file.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProjectType {
    /// Adobe Premiere Pro (.prproj)
    PremierePro,
    /// DaVinci Resolve (.drp)
    DaVinciResolve,
    /// Final Cut Pro (.fcpxml)
    FinalCutPro,
    /// After Effects (.aep)
    AfterEffects,
    /// Unknown project type
    Unknown,
}

impl ProjectType {
    /// Detect project type from file extension.
    pub fn from_path(path: &Path) -> Self {
        match path
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_lowercase())
            .as_deref()
        {
            Some("prproj") => Self::PremierePro,
            Some("drp") => Self::DaVinciResolve,
            Some("fcpxml") => Self::FinalCutPro,
            Some("aep") => Self::AfterEffects,
            _ => Self::Unknown,
        }
    }

    /// Get human-readable name.
    pub fn name(&self) -> &'static str {
        match self {
            Self::PremierePro => "Premiere Pro",
            Self::DaVinciResolve => "DaVinci Resolve",
            Self::FinalCutPro => "Final Cut Pro",
            Self::AfterEffects => "After Effects",
            Self::Unknown => "Unknown",
        }
    }
}

/// A media reference found in a project file.
#[derive(Debug, Clone)]
pub struct MediaReference {
    /// Original path as stored in project file.
    pub original_path:   String,
    /// Normalized path (resolved relative to project location).
    pub normalized_path: PathBuf,
    /// Whether the path is absolute.
    pub is_absolute:     bool,
    /// Whether the file exists on disk.
    pub exists:          bool,
    /// Media type hint (video, audio, image, project).
    pub media_type:      MediaType,
}

/// Type of media reference.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MediaType {
    Video,
    Audio,
    Image,
    Project,
    Other,
}

impl MediaType {
    /// Detect media type from file extension.
    pub fn from_path(path: &Path) -> Self {
        match path
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_lowercase())
            .as_deref()
        {
            Some(
                "mp4" | "mov" | "avi" | "mkv" | "mxf" | "m4v" | "webm" | "r3d" | "braw" | "arw",
            ) => Self::Video,
            Some("wav" | "mp3" | "aac" | "aiff" | "flac" | "ogg" | "m4a") => Self::Audio,
            Some(
                "jpg" | "jpeg" | "png" | "tiff" | "tif" | "psd" | "exr" | "dpx" | "gif" | "bmp",
            ) => Self::Image,
            Some("prproj" | "drp" | "fcpxml" | "aep") => Self::Project,
            _ => Self::Other,
        }
    }
}

/// Result of parsing a project file.
#[derive(Debug)]
pub struct ParsedProject {
    /// Path to the project file.
    pub project_path:    PathBuf,
    /// Type of project.
    pub project_type:    ProjectType,
    /// Media references found.
    pub references:      Vec<MediaReference>,
    /// Nested project references (for recursive dependency resolution).
    pub nested_projects: Vec<MediaReference>,
}

impl ParsedProject {
    /// Get all unique normalized paths.
    pub fn all_paths(&self) -> Vec<&PathBuf> {
        self.references.iter().map(|r| &r.normalized_path).collect()
    }

    /// Get missing files (files that don't exist on disk).
    pub fn missing_files(&self) -> Vec<&MediaReference> {
        self.references.iter().filter(|r| !r.exists).collect()
    }

    /// Get paths outside a given root directory.
    pub fn paths_outside_root(&self, root: &Path) -> Vec<&MediaReference> {
        let norm_root = lexically_normalize(root);
        self.references
            .iter()
            .filter(|r| {
                is_unc_or_network_path(&r.original_path)
                    || !lexically_normalize(&r.normalized_path).starts_with(&norm_root)
            })
            .collect()
    }
}

/// Trait for project file parsers.
pub trait ProjectParser {
    /// Parse a project file and extract media references.
    fn parse(&self, path: &Path) -> Result<ParsedProject, ParseError>;

    /// Check if this parser can handle the given file.
    fn can_parse(&self, path: &Path) -> bool;
}

/// Parse any supported project file.
pub fn parse_project(path: &Path) -> Result<ParsedProject, ParseError> {
    let project_type = ProjectType::from_path(path);

    match project_type {
        ProjectType::PremierePro => PremiereParser.parse(path),
        ProjectType::DaVinciResolve => ResolveParser.parse(path),
        ProjectType::FinalCutPro => FcpParser.parse(path),
        ProjectType::AfterEffects => AfterEffectsParser.parse(path),
        ProjectType::Unknown => Err(ParseError::UnsupportedType(
            path.extension()
                .and_then(|e| e.to_str())
                .unwrap_or("unknown")
                .to_string(),
        )),
    }
}

// ============================================================================
// Premiere Pro Parser (.prproj - Gzipped XML)
// ============================================================================

/// Parser for Adobe Premiere Pro project files.
pub struct PremiereParser;

impl ProjectParser for PremiereParser {
    fn parse(&self, path: &Path) -> Result<ParsedProject, ParseError> {
        let file = File::open(path)?;
        let reader = BufReader::new(file);

        // Premiere Pro files are gzip compressed
        let decoder = GzDecoder::new(reader);
        let xml_content = read_bounded_string(BufReader::new(decoder), MAX_XML_BYTES)?;

        let project_dir = path.parent().unwrap_or(Path::new("."));
        let references = parse_premiere_xml(&xml_content, project_dir)?;

        let (nested, media): (Vec<_>, Vec<_>) = references
            .into_iter()
            .partition(|r| r.media_type == MediaType::Project);

        Ok(ParsedProject {
            project_path:    path.to_path_buf(),
            project_type:    ProjectType::PremierePro,
            references:      media,
            nested_projects: nested,
        })
    }

    fn can_parse(&self, path: &Path) -> bool {
        ProjectType::from_path(path) == ProjectType::PremierePro
    }
}

/// Parse Premiere Pro XML content.
fn parse_premiere_xml(xml: &str, project_dir: &Path) -> Result<Vec<MediaReference>, ParseError> {
    let mut reader = Reader::from_str(xml);
    reader.config_mut().trim_text(true);

    let mut references = HashSet::new();
    let mut buf = Vec::new();
    let mut in_file_path = false;
    let mut in_actual_media_file_path = false;
    let mut path_text = String::new();

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) => {
                let name = e.name();
                let local_name = std::str::from_utf8(name.as_ref()).unwrap_or("");
                if local_name == "FilePath" || local_name == "ActualMediaFilePath" {
                    in_file_path = local_name == "FilePath";
                    in_actual_media_file_path = local_name == "ActualMediaFilePath";
                    path_text.clear();
                }
            },
            Ok(Event::Text(e)) => {
                if in_file_path || in_actual_media_file_path {
                    path_text.push_str(
                        &e.xml10_content()
                            .map_err(|e| ParseError::Xml(e.to_string()))?,
                    );
                }
            },
            Ok(Event::GeneralRef(e)) => {
                if in_file_path || in_actual_media_file_path {
                    append_xml_reference(&mut path_text, &e)?;
                }
            },
            Ok(Event::End(ref e)) => {
                let name = e.name();
                let local_name = std::str::from_utf8(name.as_ref()).unwrap_or("");
                if local_name == "FilePath" {
                    in_file_path = false;
                }
                if local_name == "ActualMediaFilePath" {
                    in_actual_media_file_path = false;
                }
                if local_name == "FilePath" || local_name == "ActualMediaFilePath" {
                    let path_str = path_text.trim();
                    if !path_str.is_empty() {
                        references.insert(path_str.to_string());
                    }
                    path_text.clear();
                }
            },
            Ok(Event::Eof) => break,
            Err(e) => {
                return Err(ParseError::Xml(format!(
                    "Error at position {}: {:?}",
                    reader.error_position(),
                    e
                )))
            },
            _ => {},
        }
        buf.clear();
    }

    Ok(references
        .into_iter()
        .map(|p| create_media_reference(&p, project_dir))
        .collect())
}

// ============================================================================
// DaVinci Resolve Parser (.drp - Zip containing XML)
// ============================================================================

/// Parser for DaVinci Resolve project files.
pub struct ResolveParser;

impl ProjectParser for ResolveParser {
    fn parse(&self, path: &Path) -> Result<ParsedProject, ParseError> {
        let file = File::open(path)?;
        let reader = BufReader::new(file);

        let mut archive = ZipArchive::new(reader)?;

        // Look for project.xml or similar
        let xml_content = find_and_read_xml_in_zip(&mut archive)?;

        let project_dir = path.parent().unwrap_or(Path::new("."));
        let references = parse_resolve_xml(&xml_content, project_dir)?;

        let (nested, media): (Vec<_>, Vec<_>) = references
            .into_iter()
            .partition(|r| r.media_type == MediaType::Project);

        Ok(ParsedProject {
            project_path:    path.to_path_buf(),
            project_type:    ProjectType::DaVinciResolve,
            references:      media,
            nested_projects: nested,
        })
    }

    fn can_parse(&self, path: &Path) -> bool {
        ProjectType::from_path(path) == ProjectType::DaVinciResolve
    }
}

/// Find and read XML content from a Resolve .drp zip file.
fn find_and_read_xml_in_zip(
    archive: &mut ZipArchive<BufReader<File>>,
) -> Result<String, ParseError> {
    // Try common XML file names in Resolve projects
    let xml_names = ["project.xml", "Project.xml", "timeline.xml"];

    for name in &xml_names {
        if let Ok(file) = archive.by_name(name) {
            if file.size() > MAX_XML_BYTES {
                return Err(ParseError::TooLarge { limit: MAX_XML_BYTES });
            }
            return read_bounded_string(file, MAX_XML_BYTES);
        }
    }

    // Fall back to finding any XML file (bounding cumulative bytes read).
    let mut cumulative: u64 = 0;
    for i in 0..archive.len() {
        let file = archive.by_index(i)?;
        if file.name()?.ends_with(".xml") {
            let declared = file.size();
            if declared > MAX_XML_BYTES || cumulative.saturating_add(declared) > MAX_XML_BYTES {
                return Err(ParseError::TooLarge { limit: MAX_XML_BYTES });
            }
            let remaining = MAX_XML_BYTES.saturating_sub(cumulative);
            return read_bounded_string(file, remaining);
        }
        cumulative = cumulative.saturating_add(file.size());
        if cumulative > MAX_XML_BYTES {
            return Err(ParseError::TooLarge { limit: MAX_XML_BYTES });
        }
    }

    Err(ParseError::InvalidProject("No XML file found in .drp archive".to_string()))
}

/// Parse DaVinci Resolve XML content.
fn parse_resolve_xml(xml: &str, project_dir: &Path) -> Result<Vec<MediaReference>, ParseError> {
    let mut reader = Reader::from_str(xml);
    reader.config_mut().trim_text(true);

    let mut references = HashSet::new();
    let mut buf = Vec::new();
    let mut capture_text = false;
    let mut current_element = String::new();
    let mut path_text = String::new();

    // Elements that typically contain file paths in Resolve projects
    let path_elements = ["SysPath", "FilePath", "MediaPath", "ClipPath", "Source"];

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) => {
                let name = e.name();
                let local_name = std::str::from_utf8(name.as_ref()).unwrap_or("");
                if path_elements.contains(&local_name) {
                    capture_text = true;
                    current_element = local_name.to_string();
                    path_text.clear();
                }

                // Also check for path attributes
                for attr in e.attributes().flatten() {
                    let key = std::str::from_utf8(attr.key.as_ref()).unwrap_or("");
                    if key.to_lowercase().contains("path") || key.to_lowercase().contains("file") {
                        if let Ok(value) = attr
                            .decoded_and_normalized_value(XmlVersion::Implicit1_0, reader.decoder())
                        {
                            let value_str = value.trim();
                            if !value_str.is_empty() && looks_like_path(value_str) {
                                references.insert(value_str.to_string());
                            }
                        }
                    }
                }
            },
            Ok(Event::Text(e)) => {
                if capture_text {
                    path_text.push_str(
                        &e.xml10_content()
                            .map_err(|e| ParseError::Xml(e.to_string()))?,
                    );
                }
            },
            Ok(Event::GeneralRef(e)) => {
                if capture_text {
                    append_xml_reference(&mut path_text, &e)?;
                }
            },
            Ok(Event::End(ref e)) => {
                let name = e.name();
                let local_name = std::str::from_utf8(name.as_ref()).unwrap_or("");
                if local_name == current_element {
                    let text = path_text.trim();
                    if !text.is_empty() && looks_like_path(text) {
                        references.insert(text.to_string());
                    }
                    capture_text = false;
                    current_element.clear();
                    path_text.clear();
                }
            },
            Ok(Event::Eof) => break,
            Err(e) => {
                return Err(ParseError::Xml(format!(
                    "Error at position {}: {:?}",
                    reader.error_position(),
                    e
                )))
            },
            _ => {},
        }
        buf.clear();
    }

    Ok(references
        .into_iter()
        .map(|p| create_media_reference(&p, project_dir))
        .collect())
}

// ============================================================================
// Final Cut Pro Parser (.fcpxml - Plain XML)
// ============================================================================

/// Parser for Final Cut Pro project files.
pub struct FcpParser;

impl ProjectParser for FcpParser {
    fn parse(&self, path: &Path) -> Result<ParsedProject, ParseError> {
        let file = File::open(path)?;
        let reader = BufReader::new(file);
        let xml_content = read_bounded_string(reader, MAX_XML_BYTES)?;

        let project_dir = path.parent().unwrap_or(Path::new("."));
        let references = parse_fcpxml(&xml_content, project_dir)?;

        let (nested, media): (Vec<_>, Vec<_>) = references
            .into_iter()
            .partition(|r| r.media_type == MediaType::Project);

        Ok(ParsedProject {
            project_path:    path.to_path_buf(),
            project_type:    ProjectType::FinalCutPro,
            references:      media,
            nested_projects: nested,
        })
    }

    fn can_parse(&self, path: &Path) -> bool {
        ProjectType::from_path(path) == ProjectType::FinalCutPro
    }
}

/// Parse FCPXML content.
fn parse_fcpxml(xml: &str, project_dir: &Path) -> Result<Vec<MediaReference>, ParseError> {
    let mut reader = Reader::from_str(xml);
    reader.config_mut().trim_text(true);

    let mut references = HashSet::new();
    let mut buf = Vec::new();

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e) | Event::Empty(ref e)) => {
                // FCPXML uses 'src' attribute on asset and other elements
                for attr in e.attributes().flatten() {
                    let key = std::str::from_utf8(attr.key.as_ref()).unwrap_or("");
                    if key == "src" || key == "ref" || key.contains("path") {
                        if let Ok(value) = attr
                            .decoded_and_normalized_value(XmlVersion::Implicit1_0, reader.decoder())
                        {
                            let value_str = value.trim();
                            // FCPXML often uses file:// URLs
                            let path_str = if value_str.starts_with("file://") {
                                decode_file_url(value_str)
                            } else {
                                value_str.to_string()
                            };
                            if !path_str.is_empty() && looks_like_path(&path_str) {
                                references.insert(path_str);
                            }
                        }
                    }
                }
            },
            Ok(Event::Eof) => break,
            Err(e) => {
                return Err(ParseError::Xml(format!(
                    "Error at position {}: {:?}",
                    reader.error_position(),
                    e
                )))
            },
            _ => {},
        }
        buf.clear();
    }

    Ok(references
        .into_iter()
        .map(|p| create_media_reference(&p, project_dir))
        .collect())
}

/// Append a character or predefined XML entity reference to text being
/// captured.
///
/// quick-xml 0.41 emits references as their own events. Rejecting unknown named
/// entities keeps project parsing deterministic and avoids silently corrupting
/// a media path.
fn append_xml_reference(output: &mut String, reference: &BytesRef<'_>) -> Result<(), ParseError> {
    if let Some(character) = reference
        .resolve_char_ref()
        .map_err(|e| ParseError::Xml(e.to_string()))?
    {
        output.push(character);
        return Ok(());
    }

    let name = reference
        .decode()
        .map_err(|e| ParseError::Xml(e.to_string()))?;
    let value = match name.as_ref() {
        "lt" => "<",
        "gt" => ">",
        "amp" => "&",
        "apos" => "'",
        "quot" => "\"",
        _ => return Err(ParseError::Xml(format!("unsupported XML entity reference: &{name};"))),
    };
    output.push_str(value);
    Ok(())
}

// ============================================================================
// After Effects Parser (.aep - Binary)
// ============================================================================

/// Parser for After Effects project files.
pub struct AfterEffectsParser;

impl ProjectParser for AfterEffectsParser {
    fn parse(&self, path: &Path) -> Result<ParsedProject, ParseError> {
        let file = File::open(path)?;
        let reader = BufReader::new(file);
        let data = read_bounded_bytes(reader, MAX_AEP_BYTES)?;

        let project_dir = path.parent().unwrap_or(Path::new("."));
        let references = parse_aep_binary(&data, project_dir)?;

        let (nested, media): (Vec<_>, Vec<_>) = references
            .into_iter()
            .partition(|r| r.media_type == MediaType::Project);

        Ok(ParsedProject {
            project_path:    path.to_path_buf(),
            project_type:    ProjectType::AfterEffects,
            references:      media,
            nested_projects: nested,
        })
    }

    fn can_parse(&self, path: &Path) -> bool {
        ProjectType::from_path(path) == ProjectType::AfterEffects
    }
}

/// Parse After Effects binary file for embedded paths.
fn parse_aep_binary(data: &[u8], project_dir: &Path) -> Result<Vec<MediaReference>, ParseError> {
    let mut references = HashSet::new();

    // Convert to string for regex matching (lossy, but AE paths are usually
    // ASCII)
    let text = String::from_utf8_lossy(data);

    // Patterns for various path formats that might appear in AE files
    let patterns = [
        // Windows paths
        r"[A-Za-z]:\\[^\x00-\x1f\x7f-\xff]+?\.(mov|mp4|avi|wav|mp3|jpg|jpeg|png|tiff?|psd|ai|aep)",
        // Unix/Mac paths
        r"/(?:Users|Volumes|home|mnt)[^\x00-\x1f\x7f-\xff]+?\.(mov|mp4|avi|wav|mp3|jpg|jpeg|png|tiff?|psd|ai|aep)",
    ];

    for pattern in &patterns {
        if let Ok(re) = Regex::new(pattern) {
            for cap in re.find_iter(&text) {
                let path_str = cap.as_str().trim();
                if !path_str.is_empty() {
                    references.insert(path_str.to_string());
                }
            }
        }
    }

    Ok(references
        .into_iter()
        .map(|p| create_media_reference(&p, project_dir))
        .collect())
}

// ============================================================================
// Helper Functions
// ============================================================================

/// Create a MediaReference from a path string.
///
/// Return true if `raw` is a `file://` URL whose percent-decoding yields
/// invalid UTF-8 bytes.
pub(crate) fn has_invalid_file_url_utf8(raw: &str) -> bool {
    let trimmed = raw.trim();
    (trimmed.starts_with("file://") || trimmed.starts_with("FILE://"))
        && decode_file_url_checked(trimmed).is_err()
}

/// Never calls `.exists()` on UNC/network paths, invalid-UTF-8 `file://` URLs,
/// or paths outside `project_dir`, preventing Windows SMB/NTLM outbound auth
/// and off-repo or mangled-path existence checks during parsing.
fn create_media_reference(path_str: &str, project_dir: &Path) -> MediaReference {
    let network = is_unc_or_network_path(path_str);
    let invalid_utf8 = has_invalid_file_url_utf8(path_str);
    if invalid_utf8 {
        tracing::warn!(
            "NLE reference has invalid UTF-8 percent-encoding in file URL: {}",
            path_str
        );
    }
    let decoded = if path_str.starts_with("file://") {
        decode_file_url(path_str)
    } else {
        path_str.to_string()
    };
    let normalized = lexically_normalize(&normalize_path(path_str, project_dir));
    let norm_dir = lexically_normalize(project_dir);
    let is_absolute = network
        || Path::new(&decoded).is_absolute()
        || decoded.starts_with('/')
        || (decoded.len() > 2 && &decoded[1..2] == ":");
    let exists = if network || invalid_utf8 || !normalized.starts_with(&norm_dir) {
        false
    } else {
        normalized.exists()
    };
    let media_type = MediaType::from_path(&normalized);

    MediaReference {
        original_path: path_str.to_string(),
        normalized_path: normalized,
        is_absolute,
        exists,
        media_type,
    }
}

/// Normalize a path (resolve relative paths, handle OS differences).
fn normalize_path(path_str: &str, project_dir: &Path) -> PathBuf {
    // Handle file:// URLs
    let path_str = if path_str.starts_with("file://") {
        decode_file_url(path_str)
    } else {
        path_str.to_string()
    };

    // Normalize separators (preserve leading `\\` as `//` for UNC detection)
    let path_str = path_str.replace('\\', "/");

    let path = Path::new(&path_str);

    if path.is_absolute() {
        path.to_path_buf()
    } else {
        project_dir.join(path)
    }
}

/// Decode a file:// URL to UTF-8 bytes. Returns `Err(lossy)` when decoded
/// percent-escapes form invalid UTF-8 instead of silently succeeding.
fn decode_file_url_checked(url: &str) -> Result<String, String> {
    let path = url
        .strip_prefix("file://localhost")
        .or_else(|| url.strip_prefix("file://"))
        .or_else(|| url.strip_prefix("FILE://localhost"))
        .or_else(|| url.strip_prefix("FILE://"))
        .unwrap_or(url);

    let mut bytes = Vec::with_capacity(path.len());
    let mut chars = path.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '%' {
            let mut look = chars.clone();
            let h1 = look.next();
            let h2 = look.next();
            if let (Some(a), Some(b)) = (h1, h2) {
                let mut hex = String::with_capacity(2);
                hex.push(a);
                hex.push(b);
                if let Ok(byte) = u8::from_str_radix(&hex, 16) {
                    bytes.push(byte);
                    chars.next();
                    chars.next();
                    continue;
                }
            }
            bytes.push(b'%');
        } else {
            let mut enc = [0u8; 4];
            bytes.extend_from_slice(c.encode_utf8(&mut enc).as_bytes());
        }
    }
    String::from_utf8(bytes).map_err(|e| String::from_utf8_lossy(e.as_bytes()).into_owned())
}

/// Decode a file:// URL to a UTF-8 path, preserving multi-byte UTF-8 sequences
/// and invalid `%` escapes instead of casting raw bytes as Latin-1 chars.
fn decode_file_url(url: &str) -> String {
    decode_file_url_checked(url).unwrap_or_else(|lossy| lossy)
}

/// Check if a string looks like a file path.
fn looks_like_path(s: &str) -> bool {
    // Must have some substance
    if s.len() < 3 {
        return false;
    }

    // Check for common path patterns
    let has_separator = s.contains('/') || s.contains('\\');
    let has_extension = s.contains('.') && s.rfind('.').map(|i| i < s.len() - 1).unwrap_or(false);
    let starts_like_path = s.starts_with('/')
        || s.starts_with("./")
        || s.starts_with("../")
        || (s.len() > 2 && &s[1..2] == ":")
        || s.starts_with("file://")
        || s.starts_with("Volumes/")
        || s.starts_with("Users/");

    // Exclude things that are clearly not paths
    let excluded = s.starts_with("http://")
        || s.starts_with("https://")
        || s.starts_with("data:")
        || s.contains('\n')
        || s.contains('\t');

    (has_separator || starts_like_path) && has_extension && !excluded
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_project_type_detection() {
        assert_eq!(ProjectType::from_path(Path::new("project.prproj")), ProjectType::PremierePro);
        assert_eq!(ProjectType::from_path(Path::new("project.drp")), ProjectType::DaVinciResolve);
        assert_eq!(ProjectType::from_path(Path::new("project.fcpxml")), ProjectType::FinalCutPro);
        assert_eq!(ProjectType::from_path(Path::new("project.aep")), ProjectType::AfterEffects);
        assert_eq!(ProjectType::from_path(Path::new("project.txt")), ProjectType::Unknown);
    }

    #[test]
    fn test_media_type_detection() {
        assert_eq!(MediaType::from_path(Path::new("video.mp4")), MediaType::Video);
        assert_eq!(MediaType::from_path(Path::new("audio.wav")), MediaType::Audio);
        assert_eq!(MediaType::from_path(Path::new("image.png")), MediaType::Image);
        assert_eq!(MediaType::from_path(Path::new("project.prproj")), MediaType::Project);
    }

    #[test]
    fn test_looks_like_path() {
        assert!(looks_like_path("/Users/test/video.mp4"));
        assert!(looks_like_path("C:\\Users\\test\\video.mp4"));
        assert!(looks_like_path("./media/video.mp4"));
        assert!(looks_like_path("file:///Users/test/video.mp4"));
        assert!(!looks_like_path("http://example.com/video.mp4"));
        assert!(!looks_like_path("ab"));
    }

    #[test]
    fn test_file_url_decode() {
        assert_eq!(
            decode_file_url("file:///Users/test/My%20Video.mp4"),
            "/Users/test/My Video.mp4"
        );
    }

    #[test]
    fn test_premiere_xml_reassembles_named_and_numeric_references() {
        let references = parse_premiere_xml(
            "<Project><FilePath>/Media/A&amp;B&#46;mov</FilePath></Project>",
            Path::new("/project"),
        )
        .unwrap();

        assert_eq!(references.len(), 1);
        assert_eq!(references[0].original_path, "/Media/A&B.mov");
    }

    #[test]
    fn resolve_archive_reads_known_and_nested_xml_names_without_extraction() {
        use std::io::Write;

        use zip::{write::SimpleFileOptions, ZipWriter};

        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("cut.drp");
        for member in ["project.xml", "nested/scene.xml"] {
            let mut archive = ZipWriter::new(File::create(&path).unwrap());
            archive
                .start_file(member, SimpleFileOptions::default())
                .unwrap();
            archive
                .write_all(b"<Project><SysPath>media/cut.mov</SysPath></Project>")
                .unwrap();
            archive.finish().unwrap();

            let result = parse_project(&path).unwrap();
            assert_eq!(result.references.len(), 1);
            assert_eq!(result.references[0].original_path, "media/cut.mov");
            assert_eq!(std::fs::read_dir(dir.path()).unwrap().count(), 1);
        }
    }

    #[test]
    fn test_resolve_xml_reassembles_named_and_hex_references() {
        let references = parse_resolve_xml(
            "<Project><SysPath>C:/Media/A&amp;B&#x2e;mov</SysPath></Project>",
            Path::new("/project"),
        )
        .unwrap();

        assert_eq!(references.len(), 1);
        assert_eq!(references[0].original_path, "C:/Media/A&B.mov");
    }

    #[test]
    fn test_file_url_decode_preserves_utf8_and_bad_escapes() {
        assert_eq!(
            decode_file_url("file:///Users/test/caf%C3%A9%20100%ZZ.mp4"),
            "/Users/test/café 100%ZZ.mp4"
        );
    }

    #[test]
    fn test_file_url_invalid_utf8_fails_closed_without_stat() {
        let dir = tempfile::tempdir().unwrap();
        let mangled = dir.path().join("clip\u{FFFD}.mov");
        std::fs::write(&mangled, b"decoy").unwrap();
        let path_part = dir.path().to_string_lossy().replace('\\', "/");
        let url = if path_part.starts_with('/') {
            format!("file://{path_part}/clip%FF.mov")
        } else {
            format!("file:///{path_part}/clip%FF.mov")
        };

        assert!(decode_file_url_checked(&url).is_err());
        assert!(has_invalid_file_url_utf8(&url));
        let reference = create_media_reference(&url, dir.path());
        assert!(!reference.exists);
    }

    #[test]
    fn test_unc_and_network_paths_are_rejected_without_stat() {
        assert!(is_unc_or_network_path(r"\\attacker.tld\share\clip.mov"));
        assert!(is_unc_or_network_path("//attacker.tld/share/clip.mov"));
        assert!(is_unc_or_network_path("file://attacker.tld/share/clip.mov"));
        assert!(!is_unc_or_network_path("file:///Users/test/clip.mov"));
        assert!(!is_unc_or_network_path("file://localhost/Users/test/clip.mov"));

        let r = create_media_reference(r"\\attacker.tld\share\clip.mov", Path::new("/repo"));
        assert!(r.is_absolute);
        assert!(!r.exists);
        let r2 = create_media_reference("file://attacker.tld/share/clip.mov", Path::new("/repo"));
        assert!(r2.is_absolute);
        assert!(!r2.exists);
    }

    #[test]
    fn test_lexically_normalize_resolves_parent_traversal() {
        assert_eq!(
            lexically_normalize(Path::new("/repo/sub/../../outside.mov")),
            PathBuf::from("/outside.mov")
        );
        assert_eq!(
            lexically_normalize(Path::new("/repo/sub/../media/clip.mov")),
            PathBuf::from("/repo/media/clip.mov")
        );
    }

    #[test]
    fn test_bounded_reads_reject_oversized_payloads() {
        let data = vec![b'x'; 128];
        assert!(matches!(
            read_bounded_bytes(data.as_slice(), 64),
            Err(ParseError::TooLarge { limit: 64 })
        ));
        assert!(matches!(
            read_bounded_string(data.as_slice(), 64),
            Err(ParseError::TooLarge { limit: 64 })
        ));
        assert_eq!(read_bounded_bytes(data.as_slice(), 128).unwrap().len(), 128);
    }
}
