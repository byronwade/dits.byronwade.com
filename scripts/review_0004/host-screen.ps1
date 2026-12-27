# Read-only local indicators for the custodian. No active probe or adapter changes.
[CmdletBinding()]
param([switch]$SelfTest)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Measure-DitsOfflineReadiness {
    param([System.Collections.IDictionary]$Facts)
    $reasons = [System.Collections.Generic.List[string]]::new()
    $expected = @(
        'up_adapters', 'nonloopback_addresses', 'default_routes', 'forwarding_interfaces',
        'nonloopback_routes', 'remote_tcp', 'wildcard_listeners', 'outbound_allows', 'inbound_allows'
    )
    foreach ($item in $expected) {
        if (-not $Facts.Contains($item) -or $Facts[$item] -isnot [int] -or $Facts[$item] -ne 0) {
            $reasons.Add($item)
        }
    }
    foreach ($item in @('all_profiles_default_deny','loopback_seen','route_table_seen','credential_names_absent')) {
        if (-not $Facts.Contains($item) -or $Facts[$item] -isnot [bool] -or -not $Facts[$item]) {
            $reasons.Add($item)
        }
    }
    [ordered]@{
        observed_utc = [DateTime]::UtcNow.ToString('O')
        facts = $Facts
        unresolved = @($reasons)
        disposition = $(if ($reasons.Count) {'HOLD'} else {'WITNESS_REQUIRED'})
        isolation_demonstrated = $false
        physical_independence_demonstrated = $false
        execution_authorized = $false
    }
}

if ($SelfTest) {
    $clear = @{
        up_adapters = 0; nonloopback_addresses = 0; default_routes = 0; forwarding_interfaces = 0
        nonloopback_routes = 0; remote_tcp = 0; wildcard_listeners = 0; outbound_allows = 0; inbound_allows = 0
        all_profiles_default_deny = $true; loopback_seen = $true; route_table_seen = $true
        credential_names_absent = $true
    }
    $dry = Measure-DitsOfflineReadiness $clear
    if ($dry.disposition -ne 'WITNESS_REQUIRED' -or $dry.execution_authorized -or $dry.isolation_demonstrated) {
        throw 'A screen cannot clear a host.'
    }
    $tests = 1
    foreach ($key in $clear.Keys) {
        foreach ($case in @('missing','active','null')) {
            $x = $clear.Clone()
            if ($case -eq 'missing') { $x.Remove($key) }
            elseif ($case -eq 'null') { $x[$key] = $null }
            elseif ($x[$key] -is [bool]) { $x[$key] = $false }
            else { $x[$key] = 1 }
            $failed = Measure-DitsOfflineReadiness $x
            if ($failed.disposition -ne 'HOLD' -or $failed.execution_authorized) { throw 'Negative case failed' }
            $tests++
        }
    }
    [ordered]@{synthetic_checks=$tests; execution_authorized=$false} | ConvertTo-Json -Compress
    exit 0
}

try {
    $adapters = @(Get-NetAdapter -IncludeHidden)
    $addresses = @(Get-NetIPAddress -PolicyStore ActiveStore)
    $interfaces = @(Get-NetIPInterface -PolicyStore ActiveStore)
    $routes = @(Get-NetRoute -PolicyStore ActiveStore)
    $tcp = @(Get-NetTCPConnection)
    $profiles = @(Get-NetFirewallProfile -PolicyStore ActiveStore)
    $allow = @(Get-NetFirewallRule -PolicyStore ActiveStore | Where-Object {
        $_.Enabled -eq 'True' -and $_.Action -eq 'Allow'
    })
    # Interface identity comes from the actual OS loopback addresses.
    $local = @($addresses | Where-Object { $_.IPAddress -in @('127.0.0.1','::1') })
    $loop = @($local | Select-Object -ExpandProperty InterfaceIndex -Unique)
    $data = [ordered]@{
        up_adapters = @($adapters | Where-Object { $_.Status -eq 'Up' -and $_.ifIndex -notin $loop }).Count
        nonloopback_addresses = @($addresses | Where-Object { $_.InterfaceIndex -notin $loop }).Count
        default_routes = @($routes | Where-Object { $_.DestinationPrefix -in @('0.0.0.0/0','::/0') }).Count
        forwarding_interfaces = @($interfaces | Where-Object { $_.Forwarding -eq 'Enabled' }).Count
        nonloopback_routes = @($routes | Where-Object { $_.InterfaceIndex -notin $loop }).Count
        remote_tcp = @($tcp | Where-Object { $_.State -in @('Established','SynSent','SynReceived') -and
                    $_.RemoteAddress -notin @('127.0.0.1','::1') }).Count
        wildcard_listeners = @($tcp | Where-Object { $_.State -eq 'Listen' -and
                    $_.LocalAddress -in @('::','0.0.0.0') }).Count
        outbound_allows = @($allow | Where-Object { $_.Direction -eq 'Outbound' }).Count
        inbound_allows = @($allow | Where-Object { $_.Direction -eq 'Inbound' }).Count
        all_profiles_default_deny = ($profiles.Count -eq 3 -and @($profiles | Where-Object {
            $_.Enabled -eq 'True' -and $_.DefaultInboundAction -eq 'Block' -and
            $_.DefaultOutboundAction -eq 'Block'
        }).Count -eq 3)
        loopback_seen = ($local.Count -eq 2 -and $loop.Count -eq 1)
        route_table_seen = ($routes.Count -gt 0)
        credential_names_absent = (-not (Test-Path -LiteralPath 'Env:ANTHROPIC_API_KEY') -and
                                    -not (Test-Path -LiteralPath 'Env:OPENAI_API_KEY'))
    }
    $status = Measure-DitsOfflineReadiness $data
    $status | ConvertTo-Json -Depth 4 -Compress
    if ($status.disposition -eq 'HOLD') { exit 2 }
    exit 3
}
catch {
    [ordered]@{disposition='HOLD'; reason='incomplete local inspection'; execution_authorized=$false} |
        ConvertTo-Json -Compress
    exit 4
}
