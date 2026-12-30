/** The safety test in words and from best to worst. The same words for every tool. */
import type { Damage, Power, PowerOutcome } from "./data.ts";
import { listOf } from "./format.ts";

export const worked = <T extends object>(result: T | { error: string } | null | undefined): result is T =>
  result != null && !("error" in result);

const times = (n: number, of: number) => (n === of ? `all ${of}` : `${n} of ${of}`);

export function damageWords(name: string, { tries, harmful, check, restore }: Damage): string {
  const bad = [
    restore.wrong && `handed back damaged or incomplete files without a word in ${times(restore.wrong, tries)} tries`,
    restore.warned && `handed back damaged or incomplete files with no more than a warning in ${times(restore.warned, tries)} tries`,
  ].filter((part) => typeof part === "string");
  const noticed =
    check === null
      ? "It has no command to check the whole history."
      : harmful === 0
        ? "None of the damage reached a file."
        : `Its own check noticed ${times(check, harmful)} cases that harmed a file.`;
  return `${name} ${listOf(bad) || `never handed back damaged or incomplete files without an error in ${tries} tries`}. ${noticed}`;
}
/** Lower is better: silence is worst, then a mere warning, then a check that misses damage or does not exist. */
export const damageRank = ({ harmful, check, restore }: Damage): number =>
  restore.wrong * 1e6 + restore.warned * 1e3 + (check === null ? harmful + 0.5 : harmful - check);

const both = (power: Power, outcome: PowerOutcome) => power.during[outcome] + power.after[outcome];

export function powerWords(name: string, power: Power): string {
  const all = power.tries.during + power.tries.after;
  const [stuck, lost, repair] = (["stuck", "lost", "repair"] as const).map((outcome) => both(power, outcome));
  const bad = [
    stuck && `could not go on after ${times(stuck, all)} power cuts`,
    lost && `lost older versions too after ${times(lost, all)}`,
    repair && `needed a repair first after ${times(repair, all)}`,
  ].filter((part) => typeof part === "string");
  // The last step is the same for every tool. Everything before it is the tool's own repair.
  const own = (power.repair_command?.length ?? 0) > 1;
  const helpless = stuck + lost === 0 ? "" : own ? " No repair we found for it helped there." : " We found no repair for it, neither in its manual nor in its issue list, and deleting the files left empty did not help.";
  const kept = power.after.kept;
  const really = kept === 0 ? "none was" : `${times(kept, power.tries.after)} ${kept === 1 ? "was" : "were"}`;
  return `${name} ${listOf(bad) || `could go on after all ${all} power cuts`}.${helpless} Of the ${power.tries.after} saves it had just called done, ${really} really there.`;
}
/** What the repair consists of, in words. */
export const repairWords = (power: Power): string => power.repair_command?.join(", then ") ?? "Not needed";

export const powerRank = (power: Power): number =>
  both(power, "lost") * 1e9 + both(power, "stuck") * 1e6 + both(power, "repair") * 1e3 + power.after["save-again"];
