# CI/CD Integration Guide

**Maturity:** Current

Dits can run local CLI operations in an isolated CI workspace when the runner has a
supported binary or builds the Rust workspace from source. Dits has no hosted
CI integration, token authentication, network clone, network push, artifact
hosting or webhook service.

A bounded local check can set commit identity through the environment and exercise a
repository already present in the job workspace:

    export DITS_AUTHOR_NAME="CI"
    export DITS_AUTHOR_EMAIL="ci@example.com"
    dits status
    dits fsck

Use `dits <command> --help` for the exact command surface. A release pipeline
should avoid relying on the [experimental receiver](../adr/0007-receiver-driven-sync.md)
or on unauthenticated repository serving.

See [`../STATUS.md`](../STATUS.md), the
[installation boundary](../user-guide/getting-started.md), and the
[contributor test plan](../testing/test-plan.md).
