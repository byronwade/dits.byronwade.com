//! Test-only CLI to exercise missing flags, cancellation and output limits.
use std::{env, fs, path::Path, process, thread, time::Duration};
fn main() {
    let args = env::args().skip(1).collect::<Vec<_>>().join(" ");
    match args.as_str() {
        "--version" => println!("dits 0.0.1"),
        "--help" if Path::new("old").exists() => println!("  status  View changes"),
        "--help" => println!("  status  View changes\n  log  History\n  --no-telemetry"),
        "status --help" if Path::new("refresh-only").exists() => println!("Usage: dits status"),
        "status --help" => println!("Usage: dits status [OPTIONS] --no-refresh"),
        "log --help" => println!("Usage: dits log [old syntax]"),
        "--no-telemetry status --no-refresh" => {
            assert!(env::var_os("DITS_MCP_CONFIG").is_none());
            assert!(env::var_os("DITS_TEST_SECRET").is_none());
            if Path::new("long").exists() {
                println!("{}", "x".repeat(300_000));
            } else if Path::new("sensitive").exists() {
                println!("password=do-not-return");
            } else {
                fs::write("started", process::id().to_string()).unwrap();
                thread::sleep(Duration::from_secs(20));
                fs::write("finished", b"unexpected").unwrap();
            }
        },
        _ => process::exit(42),
    }
}
