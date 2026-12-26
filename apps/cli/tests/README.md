# Dits Testing Strategy

This document explains Dits' comprehensive testing approach with multiple test suites serving different purposes.

## Test Suites Overview

Dits uses **two complementary test suites** that work together to ensure quality:

### 1. Rust Integration Tests (`tests/`)
**Location**: `apps/cli/tests/`
**Purpose**: Test internal Rust APIs and core functionality
**Runtime**: Fast, runs during `cargo test`
**Coverage**: Unit tests, integration tests, performance benchmarks

**What it tests:**
- Internal data structures (chunks, manifests, commits)
- Core algorithms (FastCDC, hashing, deduplication)
- Repository operations at the Rust API level
- Performance characteristics
- Edge cases and error handling

**When to use:**
- Testing new Rust functionality
- Performance regression testing
- API contract verification
- Internal logic validation

### 2. CLI Functional Tests (`t/`)
**Location**: `apps/cli/t/`
**Purpose**: Test end-to-end CLI behavior and user experience
**Runtime**: Tests actual binary, slower but comprehensive
**Coverage**: Full user workflows, CLI interface, error messages

**What it tests:**
- Command-line interface behavior
- User workflows (init → add → commit → checkout)
- Error messages and help text
- File handling edge cases
- Cross-platform compatibility
- Real-world usage scenarios

**When to use:**
- Testing CLI commands and flags
- User experience validation
- Integration testing
- Release verification

## Why Two Suites?

### Different Testing Levels
```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   User Commands │ -> │   CLI Interface │ -> │  Rust Libraries │
│   (t/ tests)    │    │                 │    │ (tests/ tests)  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

- **CLI tests** verify the complete user experience
- **Rust tests** verify the underlying implementation

### Different Performance Characteristics
- **Rust tests**: Fast (< 1 second), run frequently during development
- **CLI tests**: Exercise the built executable through scripts in CI

### Different Failure Modes
- **Rust test failures**: Indicate internal logic bugs
- **CLI test failures**: Indicate user experience issues

## Running Tests

Run from the repository root. Build the CLI before the shell tests.

```bash
cargo test --locked --workspace
cargo build --locked --release -p dits
export DITS_BUILD_DIR="$PWD/target/release"
bash apps/cli/t/run-tests.sh
bash apps/cli/t/run-tests.sh -r "t0100"
bash apps/cli/t/run-tests.sh -r "t0200"
(cd apps/cli/t && bash ./qa/t1400-network-failures.sh)
```

The runner selects top-level wrappers by filename. The QA regression above
is invoked separately. See the [workflow](../../../.github/workflows/ci.yml)
for the Linux environment.

## Test Organization

### CLI Tests (`t/`)
```
t/
├── basic/          # Core functionality
├── core/           # Feature-specific tests
├── qa/             # Quality assurance
├── advanced/       # Advanced features
├── infra/          # Infrastructure validation
├── perf/           # Performance tests
├── lib/            # Shared test utilities
├── lint/           # Code quality tools
└── utils/          # Test runners and helpers
```

### Rust Tests (`tests/`)
```
tests/
├── integration_tests.rs   # API and repository coverage
├── commands/              # CLI scenarios
├── store/                 # Repository invariants
├── sync_graph.rs          # Trusted source and local receiver cases
└── README.md              # This guide
```

## Contributing

### Adding Rust Tests
Add to `tests/integration_tests.rs` in the appropriate module:
```rust
mod my_feature_tests {
    use super::*;

    #[test]
    fn test_my_feature() {
        // Test internal API
    }
}
```

### Adding CLI Tests
Create a top-level `t/tNNNN-description.sh` or add a wrapper for the new suite.
```bash
#!/bin/sh

test_description="Test my feature"

. ./test-lib.sh

# Your tests here
```

## CI Integration

CI runs Rust and shell tests on pull requests and pushes targeting `main`
or `develop`, as well as manual runs. Check the [test plan](../../../docs/testing/test-plan.md)
for other workspaces and tooling.

## Best Practices

### Rust Tests
- Focus on internal API behavior
- Test edge cases and error conditions
- Include performance assertions
- Use realistic test data

### CLI Tests
- Test complete user workflows
- Verify error messages are helpful
- Test with various file types and sizes
- Include real-world usage scenarios

## Test Data

Shared test utilities:
- `t/lib/test-lib.sh` - Core CLI testing framework
- `t/lib/lib-chunking.sh` - Chunking test helpers
- `t/lib/lib-repo.sh` - Repository test helpers
- `t/lib/lib-video.sh` - Video processing helpers

## Troubleshooting

### Rust Tests Failing
- Check internal API changes
- Verify test data is realistic
- Run with `--nocapture` for debug output

### CLI Tests Failing
- Ensure binary is built (`cargo build --locked`)
- Check file permissions
- Verify test environment setup


