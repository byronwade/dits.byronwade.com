// Rivals that are not in the charts, and why. Shown on the website in full, so
// nobody has to wonder whether a tool was left out because it would have won.
//
// The rule (PROTOCOL.md): a tool is tested when it keeps versions of ordinary
// files, has a stable release from the last two years that anybody can download
// in exactly that version, runs on Linux without an account, licence key, server
// or window, may be compared under its own terms, and is really used (100 GitHub
// stars, or shipped by Debian).
// Checked on 2026-12-29.

export const REASONS = {
  account: "Needs an account and a network connection. This test uses neither",
  terms: "Permission for this comparison has not been established",
  setup: "Could not set it up in the offline test environment",
  platform: "Does not run on Linux, or only with a window",
  server: "Needs a server of its own",
  purpose: "Made for a different job",
  early: "Still a test version, or used by very few people so far",
  gone: "No stable release in the last two years, or withdrawn",
  unpinned: "Cannot be downloaded in a fixed version, so nobody could repeat the test",
  same: "Built on a tool that is already in the charts",
};

export const NOT_TESTED = [
  { name: "Got (gotvc)", reason: "setup", url: "https://github.com/gotvc/got", note: "Version 0.5.0 could not initialize without a Blobcache identity. Game of Trees is a separate program" },
  {
    name: "Perforce P4", reason: "terms", url: "https://www.perforce.com/legal",
  },
  {
    name: "Unity Version Control (Plastic SCM)", reason: "terms", url: "https://unity.com/legal/terms-of-service",
  },
  { name: "GitHub, GitLab and Bitbucket", reason: "account", url: "https://docs.github.com/en/billing/concepts/product-billing/git-lfs", note: "They store Git and Git LFS projects, and both of those are in the charts" },
  { name: "Hugging Face Hub (Xet)", reason: "account", url: "https://huggingface.co/docs/hub/xet/index", note: "Its storage engine splits files into pieces, but its makers call the local folder mode a client for testing" },
  { name: "Diversion", reason: "account", url: "https://www.diversion.dev/pricing" },
  { name: "LucidLink", reason: "account", url: "https://www.lucidlink.com" },
  { name: "Frame.io", reason: "account", url: "https://frame.io" },
  { name: "Dropbox, Google Drive and OneDrive", reason: "account", url: "https://help.dropbox.com/delete-restore/version-history-overview" },
  { name: "Tarsnap", reason: "account", url: "https://www.tarsnap.com/gettingstarted.html", note: "Backs up to its own paid online storage" },
  { name: "ClearMesh", reason: "account", url: "https://github.com/clearmeshhq/clearmesh-cli" },
  { name: "Assembla", reason: "account", url: "https://get.assembla.com", note: "Hosts Perforce, Subversion and Git" },
  { name: "Anchorpoint", reason: "platform", url: "https://www.anchorpoint.app/policies/facts", note: "Windows and macOS. Works on top of Git LFS or Lore, which are both in the charts" },
  { name: "P4 One", reason: "platform", url: "https://www.perforce.com/products/p4/p4-one", note: "A desktop app with no Linux version" },
  { name: "Alienbrain", reason: "platform", url: "https://www.alienbrain.com", note: "Windows only" },
  { name: "PostLab", reason: "platform", url: "https://hedge.co/products/postlab", note: "macOS only" },
  { name: "Apple Time Machine and Windows File History", reason: "platform", url: "https://support.apple.com/en-us/104984", note: "\"rsync snapshots\" in the charts works on the same idea" },
  { name: "Ark VCS", reason: "platform", url: "https://ark-vcs.com/download.html", note: "It runs on Linux, but the password has to be typed by hand and the full check exists only in its window" },
  { name: "Clustta", reason: "platform", url: "https://clustta.com", note: "A desktop app without commands to save or restore" },
  { name: "Quilt", reason: "account", url: "https://docs.quilt.bio", note: "Keeps its history in Amazon's online storage" },
  { name: "Pachyderm", reason: "server", url: "https://github.com/pachyderm/pachyderm", note: "Runs on a Kubernetes cluster" },
  { name: "lakeFS", reason: "server", url: "https://lakefs.io", note: "Versions cloud storage, not folders on your computer" },
  { name: "Bacula, Amanda, BURP and Proxmox Backup", reason: "server", url: "https://www.bacula.org" },
  { name: "DwarFS", reason: "purpose", url: "https://github.com/mhx/dwarfs", note: "Packs a folder into one finished, read-only image. It cannot add a new version to it" },
  { name: "bita", reason: "purpose", url: "https://github.com/oll3/bita", note: "Delivers updates of a single file, without a history" },
  { name: "Kart", reason: "purpose", url: "https://kartproject.org", note: "Versions maps and tables, not ordinary files" },
  { name: "Dolt", reason: "purpose", url: "https://www.dolthub.com", note: "Versions tables inside a database, not files" },
  { name: "Btrfs and ZFS snapshots", reason: "purpose", url: "https://openzfs.org", note: "A feature of the disk format itself, so every tool here could also run on top of it" },
  { name: "Pijul", reason: "early", url: "https://pijul.org", note: "Still a beta, and it has no command to check stored data" },
  { name: "Kimura SCM", reason: "early", url: "https://www.kimurascm.com/download/", note: "Still a beta" },
  { name: "Xvc", reason: "early", url: "https://github.com/iesahin/xvc", note: "It had 80 GitHub stars when we looked, and our limit is 100. It keeps a full copy of every version" },
  { name: "Kelp, Takewhale, CBX, Nipa, Lode and pyn", reason: "early", url: "https://github.com/EvanLuo42/kelp", note: "New projects for the same job, each with fewer than ten GitHub stars when we looked" },
  { name: "GitButler", reason: "same", url: "https://gitbutler.com", note: "Keeps its history in Git" },
  { name: "DataLad", reason: "same", url: "https://www.datalad.org", note: "Keeps its files in git-annex" },
  { name: "Timeshift, Back In Time and rsnapshot", reason: "same", url: "https://rsnapshot.org", note: "They are built on rsync snapshots" },
  { name: "bupstash", reason: "gone", url: "https://github.com/andrewchambers/bupstash", note: "Last release in 2022" },
  { name: "casync", reason: "gone", url: "https://github.com/systemd/casync", note: "Last release in 2017. desync continues the idea and is in the charts" },
  { name: "Dud", reason: "gone", url: "https://github.com/kevin-hanselman/dud", note: "Last release in June 2024" },
  { name: "ArtiVC", reason: "gone", url: "https://github.com/InfuseAI/ArtiVC", note: "Last release in February 2023" },
  { name: "git-theta", reason: "gone", url: "https://github.com/r-three/git-theta", note: "Last release in 2023" },
  { name: "Conserve", reason: "gone", url: "https://github.com/sourcefrog/conserve", note: "Last release in November 2023" },
  { name: "ZBackup", reason: "gone", url: "https://github.com/zbackup/zbackup", note: "Last release in 2015" },
  { name: "HashBackup", reason: "unpinned", url: "https://www.hashbackup.com", note: "Free but closed source. The download fetches whatever version is current when you first start it" },
  { name: "Mudstack", reason: "gone", url: "https://mudstack.com", note: "Closed in September 2026" },
  { name: "SnowFS", reason: "gone", url: "https://www.perforce.com/products/p4/p4-one", note: "Withdrawn. Its app became P4 One" },
];
