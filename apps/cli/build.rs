use std::env;

fn main() {
    println!("cargo:rerun-if-changed=build.rs");
    // Clap's unoptimized command builder alone needs almost 2 MiB. MSVC
    // reserves 1 MiB by default, so even debug 'dits --help' can overflow.
    if env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows")
        && env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("msvc")
        && env::var("PROFILE").as_deref() == Ok("debug")
    {
        println!("cargo:rustc-link-arg-bin=dits=/STACK:8388608");
    }
}
