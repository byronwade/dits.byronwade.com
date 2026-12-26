# Original CLI shell test plan

**Maturity:** Historical

This is the original test catalog. Its coverage claims, counts and commands
were aspirational. Use the [CLI test guide](../../apps/cli/tests/README.md)
and [CI workflow](../../.github/workflows/ci.yml) to identify actual checks.

---

DITS Testing Infrastructure
==========================

This directory contains the **most comprehensive testing framework** ever built for a version control system,
inspired by Git's legendary testing approach but dramatically expanded to cover every conceivable aspect of DITS usage.
The framework provides unit tests (Rust-based), integration tests (shell script-based), performance tests,
security tests, and real-world workflow simulations.

**Testing Coverage Areas:**
- ✅ **FastCDC Chunking**: All file types, edge cases, corruption, determinism
- ✅ **Video Workflows**: MP4/MOV/MPX parsing, codecs, NLE integration, proxies
- ✅ **File Types**: 50+ formats (images, audio, documents, archives, executables, 3D, games)
- ✅ **Creative Assets**: OBJ/FBX/COLLADA/glTF/USD, Unity/Unreal/Godot, materials, shaders
- ✅ **3D Models**: Blender/Maya/3ds Max, animations, rigging, PBR materials
- ✅ **Game Assets**: Custom engines, middleware, audio, pipelines, proprietary formats
- ✅ **Git Recovery**: Diff/merge/blame/reset/revert for all creative file types
- ✅ **Asset Workflows**: Branching strategies, release management, corruption recovery
- ✅ **Edge Cases**: Disk full, permissions, corruption, interruptions
- ✅ **Concurrency**: Race conditions, locks, high concurrency (100+ operations)
- ✅ **Data Integrity**: Bit flips, silent corruption, recovery, long-term storage
- ✅ **Stress Testing**: 10GB+ files, 100k+ files, extreme scenarios
- ✅ **Security**: Encryption, authentication, access control, data leakage
- ✅ **Workflows**: NLE editing, team collaboration, CI/CD, backup/recovery
- ✅ **Cross-Platform**: Filesystems, permissions, Unicode, long paths, case sensitivity
- ✅ **Network Resilience**: Connection failures, timeouts, interruptions
- ✅ **Long-term Aging**: Large repos (1000+ commits), corruption recovery, migration
- ✅ **Massive Concurrency**: 1000+ concurrent operations, 1TB workload simulation
- ✅ **Performance**: Regression testing, benchmarks, scaling validation

Directory Structure
-------------------

```
t/
├── README                   # This documentation
├── basic/                   # Basic functionality tests
│   ├── t0000-basic.sh       # Core CLI functionality
│   ├── t0001-chunking.sh    # Basic FastCDC operations
│   ├── t0002-repository.sh  # Repository management
│   └── t0003-cli-commands.sh # All CLI commands (50+ verified)
├── core/                    # Core feature tests
│   ├── t0100-fastcdc-comprehensive.sh  # Ultimate FastCDC testing
│   ├── t0200-video-comprehensive.sh    # Complete video workflow testing
│   ├── t0300-file-types-comprehensive.sh  # 20+ file formats
│   └── t0301-creative-assets-comprehensive.sh  # Creative industry assets
├── qa/                      # Quality assurance tests
│   ├── t0400-edge-cases-errors.sh       # Error conditions & edge cases
│   ├── t0500-concurrent-access.sh       # Race conditions & concurrency
│   ├── t0600-data-integrity.sh          # Corruption & recovery testing
│   ├── t0700-stress-extreme.sh          # Extreme stress scenarios
│   ├── t0800-security-testing.sh        # Security & encryption
│   ├── t1300-cross-platform.sh          # Cross-platform compatibility
│   ├── t1400-network-failures.sh        # Network failure scenarios
│   ├── t1500-long-term-aging.sh         # Long-term repository aging
│   ├── t1600-massive-concurrency.sh     # 1TB workload simulation
│   └── t1700-git-recovery-creative-assets.sh  # Git recovery for creative assets
├── advanced/                # Advanced feature tests
│   ├── t0900-workflow-simulations.sh    # Real-world workflow testing
│   ├── t1000-p2p-networking.sh          # P2P networking
│   ├── t1100-storage-lifecycle.sh       # Storage lifecycle
│   └── t1200-audit-compliance.sh        # Audit & compliance
├── infra/                   # Infrastructure validation
│   └── t9999-infrastructure-validation.sh # Infrastructure testing
├── perf/                    # Performance regression tests
│   ├── p0001-chunking-performance.sh
│   └── p0002-video-performance.sh
├── lib/                     # Test libraries and utilities
│   ├── test-lib.sh          # Core testing library (500+ lines)
│   ├── lib-chunking.sh      # Chunking test helpers
│   ├── lib-repo.sh          # Repository test helpers
│   └── lib-video.sh         # Video test helpers
├── lint/                    # Code quality tools
│   ├── chainlint.pl         # Test script quality validation
│   └── chainlint-cat.pl     # Chainlint helper
└── utils/                   # Utility scripts
    ├── run-tests.sh         # Advanced test runner with parallel execution
    ├── simple-test.sh       # Simple test runner
    └── test_video_features.sh # Video feature testing utility

## Test Categories & Purposes

### Basic Tests (`basic/`) - Foundation
**Purpose**: Verify core functionality works end-to-end
**Scope**: Essential CLI commands, repository lifecycle
**Audience**: All developers, runs on every change

Tests basic workflows:
- Repository initialization and structure
- File addition and status tracking
- Commit creation and history
- CLI command parsing and help

### Core Tests (`core/`) - Feature Validation
**Purpose**: Comprehensive testing of core algorithms and features
**Scope**: FastCDC chunking, video processing, file type handling
**Audience**: Algorithm developers, feature teams

Validates:
- Chunking determinism and correctness
- Video-aware chunking (keyframes, atoms)
- File type detection and handling
- Deduplication accuracy

### QA Tests (`qa/`) - Quality Assurance
**Purpose**: Stress testing, edge cases, and reliability validation
**Scope**: Error conditions, concurrency, data integrity
**Audience**: QA team, release validation

Ensures robustness:
- Error handling and recovery
- Race conditions and locking
- Data corruption detection
- Performance under stress
- Security boundaries

### Advanced Tests (`advanced/`) - Feature Integration
**Purpose**: Test complex workflows and advanced features
**Scope**: P2P networking, storage lifecycle, compliance
**Audience**: Feature teams, integration testing

Validates complex scenarios:
- Multi-user workflows
- Network operations and sync
- Storage tier transitions
- Audit logging and compliance
- Cross-system integration

### Infrastructure Tests (`infra/`) - System Validation
**Purpose**: Ensure deployment and infrastructure works
**Scope**: Containerization, networking, persistence
**Audience**: DevOps, deployment validation

Tests system-level concerns:
- Container startup and configuration
- Network connectivity and security
- Database migrations and schemas
- Monitoring and logging
- Backup and recovery procedures

### Performance Tests (`perf/`) - Regression Detection
**Purpose**: Detect performance regressions and bottlenecks
**Scope**: Speed, memory usage, scalability
**Audience**: Performance team, CI/CD

Measures and validates:
- Chunking throughput
- Video processing speed
- Memory usage patterns
- Network transfer rates
- Database query performance

Helper Libraries:
├── lib-repo.sh               # Repository operations
├── lib-chunking.sh           # FastCDC chunking helpers
├── lib-video.sh              # Video and NLE operations
└── (extensible for new features)
```

Test Categories
---------------

### 🎯 **Foundation Tests (t0000-t0003)**
- **t0000-basic.sh**: Core CLI functionality, repository initialization
- **t0001-chunking.sh**: Basic FastCDC operations, determinism, deduplication
- **t0002-repository.sh**: Git-like operations (branch, merge, checkout)
- **t0003-cli-commands.sh**: All 50+ CLI commands with comprehensive verification

### 🔬 **t0100: FastCDC Comprehensive Testing**
**Ultimate chunking algorithm validation:**
- ✅ File Types: Text, binary, compressed, sparse, all encodings
- ✅ Size Extremes: 1-byte to 10GB files, boundary conditions
- ✅ Data Patterns: Repetitive, alternating, incremental, all-zero, all-FF
- ✅ Determinism: Identical inputs produce identical chunks always
- ✅ Deduplication: Perfect deduplication of identical data
- ✅ Performance: Sub-second chunking for large files
- ✅ Edge Cases: Empty files, single bytes, prime-sized files
- ✅ Corruption: Bit flips, burst errors, partial writes, silent corruption

### 🎬 **t0200: Video Comprehensive Testing**
**Complete video production workflow coverage:**
- ✅ Formats: MP4, MOV, MXF, fragmented MP4, multi-track files
- ✅ Codecs: H.264, H.265/HEVC, ProRes, DNxHD, AAC, FLAC
- ✅ Resolutions: SD to 8K, high frame rates (120fps+)
- ✅ Keyframes: GOP alignment, scene change detection
- ✅ Proxies: Multi-resolution proxy generation (1080p, 720p, 540p)
- ✅ NLE Integration: Premiere Pro, DaVinci Resolve, After Effects workflows

### 📁 **t0300: File Types Comprehensive Testing**
**20+ file formats with full fidelity:**
- ✅ Images: JPEG, PNG, TIFF, BMP, GIF, WebP, RAW (CR2, NEF), PSD, AI
- ✅ Audio: WAV, MP3, AAC, FLAC, OGG, AIFF, multichannel formats
- ✅ Video: MP4, MOV, AVI, MKV, WebM, MXF, ProRes, DNxHD
- ✅ Documents: PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, ODT, RTF
- ✅ Archives: ZIP, TAR, GZ, BZ2, 7Z, RAR, ISO
- ✅ 3D: OBJ, FBX, BLEND, ABC, USD, GLTF

### ⚠️ **t0400: Edge Cases & Error Conditions**
**Every possible failure scenario:**
- ✅ Disk Space: Full disks, quota exceeded, sparse file handling
- ✅ Permissions: Read-only files, directory access denied, ownership
- ✅ Network: Timeouts, disconnections, partition scenarios
- ✅ Memory: Out-of-memory, address space exhaustion
- ✅ File Handles: Descriptor limits, concurrent file access
- ✅ Interruption: SIGTERM, SIGKILL, power loss simulation

### 🏃 **t0500: Concurrent Access & Race Conditions**
**Threading and synchronization validation:**
- ✅ Basic Concurrency: 100+ simultaneous operations
- ✅ Race Conditions: File access, chunking, repository state
- ✅ Lock Contention: Deadlock prevention, starvation avoidance
- ✅ File System: Concurrent directory operations, rename conflicts
- ✅ Memory: Cache consistency, shared data structures
- ✅ Network: Push/pull conflicts, merge synchronization

### 🔒 **t0600: Data Integrity & Corruption Testing**
**Bulletproof data preservation:**
- ✅ Checksums: BLAKE3 validation, CRC verification
- ✅ Bit Corruption: Single/multiple bit flips, burst errors
- ✅ Partial Writes: Interrupted I/O, truncated files
- ✅ Silent Corruption: Memory bit flips, disk errors
- ✅ Recovery: Automatic repair, backup restoration
- ✅ Long-term: Storage media degradation simulation

### 💪 **t0700: Extreme Stress Testing**
**System limits and beyond:**
- ✅ File Sizes: 1GB, 10GB, 100GB+ individual files
- ✅ File Counts: 10k, 100k, 1M+ files in single repository
- ✅ Concurrency: 1000+ simultaneous operations
- ✅ Memory Pressure: Working sets larger than RAM
- ✅ I/O Load: Sequential/random access patterns, queue depths
- ✅ Time: Operations lasting hours, background processing

### 🔐 **t0800: Security Testing**
**Comprehensive security validation:**
- ✅ Encryption: Key management, convergent encryption
- ✅ Authentication: Password validation, session management
- ✅ Authorization: Access control, permission enforcement
- ✅ Data Leakage: Temporary files, memory dumps, side channels
- ✅ Secure Deletion: Cryptographic erasure, overwrite patterns
- ✅ Audit Logs: Tamper-evident logging, compliance verification

### 🎭 **t0900: Real-World Workflow Simulations**
**Actual production scenarios:**
- ✅ NLE Workflows: Premiere, DaVinci, After Effects full pipelines
- ✅ Team Collaboration: Multi-artist projects, conflict resolution
- ✅ CI/CD Integration: Automated builds, testing, deployment
- ✅ Content Delivery: Encoding farms, distribution networks
- ✅ Backup/Recovery: Disaster scenarios, business continuity

### 🌐 **t1000: P2P Networking & Distributed Systems**
**Peer-to-peer and distributed operations:**
- ✅ Network Topologies: NAT traversal, firewall penetration, connection stability
- ✅ Peer Discovery: Local network, internet rendezvous, DHT, bootstrap nodes
- ✅ Distributed Sync: Conflict resolution, eventual consistency, delta sync
- ✅ Bandwidth Management: Throttling, prioritization, QoS, adaptive controls
- ✅ Security: End-to-end encryption, certificate validation, protocol versioning
- ✅ Resilience: Network partitions, offline operation, resumable transfers
- ✅ Performance: Various network conditions, latency simulation, packet loss

### 🗄️ **t1100: Storage Lifecycle Management**
**Data lifecycle and tier management:**
- ✅ Freeze/Thaw: Storage tier transitions, data integrity preservation
- ✅ Lifecycle Policies: Automatic age-based, access-pattern-based enforcement
- ✅ Cost Optimization: Data placement, performance vs cost tradeoffs
- ✅ Retention Policies: Regulatory compliance, legal hold, deletion controls
- ✅ Storage Quotas: Enforcement, warnings, alerts, usage tracking
- ✅ Data Aging: Archival processes, restoration, integrity verification
- ✅ Backup Integration: Disaster recovery, RTO/RPO compliance
- ✅ Regulatory: GDPR, HIPAA, SOX data lifecycle compliance

### 📋 **t1200: Audit & Compliance Testing**
**Regulatory compliance and audit trails:**
- ✅ Audit Logging: Immutable logs, tamper detection, cryptographic signing
- ✅ Regulatory Compliance: GDPR, HIPAA, SOX, PCI-DSS requirement validation
- ✅ Data Provenance: Chain of custody, data lineage, provenance tracking
- ✅ Access Monitoring: Real-time logging, anomaly detection, alerting
- ✅ Compliance Reporting: Automated reports, third-party attestation
- ✅ Data Retention: Regulatory deletion, right to erasure, anonymization
- ✅ Cross-Border Controls: Data sovereignty, transfer authorization
- ✅ Real-Time Monitoring: Continuous compliance, violation detection

### 🏃 **Performance Tests (t/perf/)**
**Regression prevention and optimization:**
- ✅ Chunking Speed: 1MB/s, 100MB/s, 1GB/s+ performance targets
- ✅ Deduplication: Efficiency metrics, false positive rates
- ✅ Memory Usage: Peak consumption, memory leak detection
- ✅ I/O Patterns: Sequential vs random, read/write ratios
- ✅ Scaling: Performance vs file size, concurrency levels

### 🛠️ **Helper Libraries**
- **lib-repo.sh**: Repository operations (init, commit, branch, merge)
- **lib-chunking.sh**: FastCDC operations (chunking, deduplication, verification)
- **lib-video.sh**: Video workflows (MP4 parsing, proxies, NLE integration)

Running Tests
-------------

### Basic Integration Tests
```bash
# Run all integration tests
just test-integration

# Run with verbose output
just test-integration-verbose

# Run in parallel (requires `prove`)
just test-integration-parallel
```

### Performance Tests
```bash
just test-performance
```

### Chainlint Validation
```bash
just test-chainlint
```

### All Tests
```bash
just test-all
```

Test Structure
--------------

Each test script follows this pattern:

```bash
#!/bin/sh

test_description='Description of what this test covers'

. ./test-lib.sh          # Load core testing functions
. ./lib-helper.sh        # Load specific helpers if needed

# Test cases
test_expect_success 'test description' '
    # Test commands here
    command1 &&
    command2 &&
    test_expectation
'

test_expect_failure 'test that should fail' '
    # Commands that should fail
'

test_done
```

Test Functions
--------------

### Core Functions
- `test_expect_success`: Test that should succeed
- `test_expect_failure`: Test that should fail
- `test_skip`: Skip a test
- `test_expect_fast`: Performance test with time limit

### Repository Helpers
- `test_create_repo`: Create test repository
- `test_repo_commit_file`: Add and commit a file
- `test_repo_file_content`: Verify file content
- `test_repo_clone`: Clone repository

### Chunking Helpers
- `test_create_chunking_file`: Create test file for chunking
- `test_verify_chunking`: Verify chunking worked
- `test_deduplication`: Test deduplication
- `test_chunking_performance`: Performance test chunking

### Video Helpers
- `test_create_minimal_mp4`: Create test MP4 file
- `test_mp4_inspect`: Test MP4 inspection
- `test_video_segment`: Test video segmentation
- `test_proxy_generate`: Test proxy generation

Writing New Tests
-----------------

1. **Choose a test number**: Use the next available tXXXX.sh or pXXXX.sh
2. **Include test-lib.sh**: Source the core library
3. **Use descriptive names**: Make test descriptions clear
4. **Keep tests focused**: One test per logical operation
5. **Use && chains**: For multi-command tests
6. **Clean up**: Tests are run in isolated directories

Example:

```bash
test_expect_success 'my new feature works' '
    # Setup
    test_create_repo test-repo &&
    cd test-repo &&

    # Test the feature
    "$DITS_BINARY" my-command arg1 arg2 &&
    test_file_exists expected-output.txt &&

    cd ..
'
```

Performance Testing
-------------------

Performance tests ensure operations meet timing requirements:

```bash
test_expect_fast "operation description" 1000 '
    # Commands to time (max 1000ms)
    "$DITS_BINARY" slow-command
'
```

Chainlint Validation
--------------------

Chainlint ensures test script quality by checking:
- Proper test structure
- No nested test functions
- Proper && chain continuations
- Valid test descriptions

Run chainlint before committing new tests:

```bash
just test-chainlint
```

Test Output
-----------

Tests support multiple output formats:

### TAP Format
```bash
GIT_TEST_TAP=1 ./run-tests.sh
```

### Verbose Output
```bash
./run-tests.sh -v
```

### Debug Output
```bash
./run-tests.sh -d
```

Parallel Execution
------------------

If `prove` is installed, tests can run in parallel:

```bash
./run-tests.sh --prove
# or
just test-integration-parallel
```

Test Environment
----------------

Tests run in isolated environments with:
- Unique temporary directories
- Clean DITS installations
- No global configuration interference
- Automatic cleanup on exit

Debugging Tests
---------------

To debug a failing test:

1. Run with verbose output: `./run-tests.sh -v -r tXXXX`
2. Check the trash directory: `ls -la t/trash.$$/`
3. Run individual test: `sh t/tXXXX.sh`
4. Add debug output: `GIT_TEST_DEBUG=1 sh t/tXXXX.sh`

When to Run Tests
-----------------

### Development Workflow
- **Basic tests** (`basic/`): Run on every code change
- **Core tests** (`core/`): Run when modifying algorithms or core features
- **QA tests** (`qa/`): Run before commits and PRs
- **Advanced tests** (`advanced/`): Run for feature integration
- **Performance tests** (`perf/`): Run weekly or for performance changes
- **Infrastructure tests** (`infra/`): Run before deployments

### CI Pipeline
```bash
# Fast feedback (every commit)
./run-tests.sh -r "basic/"

# Comprehensive validation (PR/merge)
./run-tests.sh -r "basic/ core/ qa/"

# Full release validation
./run-tests.sh
```

### Quick Test Commands
```bash
# Test just your changes
cd t && ./run-tests.sh t0000 t0001

# Test specific functionality
cd t && ./run-tests.sh -r "core/t0100"  # FastCDC
cd t && ./run-tests.sh -r "core/t0200"  # Video
cd t && ./run-tests.sh -r "qa/"         # All QA tests

# Performance regression check
cd t && ./run-tests.sh -r "perf/"
```

Contributing
------------

When adding new functionality:

1. Write integration tests in `t/`
2. Add helper functions to appropriate `lib-*.sh`
3. Run chainlint validation
4. Ensure tests pass in CI
5. Update this README if needed
