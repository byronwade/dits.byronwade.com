//! Malformed configuration must not be silently replaced with defaults.

use std::{fs, path::Path};

use assert_cmd::Command;
use tempfile::TempDir;

fn dits(dir: &Path, home: &Path) -> Command {
    let mut command = Command::cargo_bin("dits").unwrap();
    command
        .current_dir(dir)
        .env("XDG_CONFIG_HOME", home)
        .env("USERPROFILE", home)
        .env("HOME", home);
    command
}

#[test]
fn malformed_global_config_is_never_overwritten_by_telemetry_commands() {
    let tmp = TempDir::new().unwrap();
    let home = tmp.path().join("config-home");
    // Match dirs::config_dir in the child, including Windows' roaming known folder.
    let config_home = if cfg!(windows) {
        home.join("AppData").join("Roaming")
    } else if cfg!(target_os = "macos") {
        home.join("Library/Application Support")
    } else {
        home.clone()
    };
    let config_path = config_home.join("dits").join("config.toml");
    fs::create_dir_all(config_path.parent().unwrap()).unwrap();
    let malformed = b"[telemetry\nenabled = maybe\n";
    fs::write(&config_path, malformed).unwrap();

    // Unrelated local operations can proceed with telemetry disabled, but must
    // preserve the malformed global file for explicit repair.
    let repo = tmp.path().join("repo");
    fs::create_dir(&repo).unwrap();
    let init = dits(&repo, &home).arg("init").assert().success();
    // Never exercise enable/disable if the CLI resolved a different profile.
    assert!(String::from_utf8_lossy(&init.get_output().stderr)
        .contains(config_path.to_string_lossy().as_ref()));
    assert_eq!(fs::read(&config_path).unwrap(), malformed);

    // Telemetry cannot truthfully report or safely mutate state it could not
    // parse, so every telemetry action fails without replacing the file.
    for action in ["status", "enable", "disable"] {
        dits(&repo, &home)
            .args(["telemetry", action])
            .assert()
            .failure();
        assert_eq!(fs::read(&config_path).unwrap(), malformed);
    }
}
