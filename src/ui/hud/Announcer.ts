import type { Match } from "../../match/Match";
import { el, urdu } from "../dom";

const URDU_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

interface Announcement {
  kind: string;
  urdu: string;
  english: string;
}

// The large words in the middle: the round, "Fight", K.O. and who won the round.
export class Announcer {
  readonly element = el("div", { class: "announce", role: "status" });
  private shown = "";

  constructor(
    private match: Match,
    private names: { name: string; urduName: string }[],
  ) {}

  update(): void {
    const next = this.choose();
    const key = next ? next.kind + next.english : "";
    if (key === this.shown) return;
    this.shown = key;
    this.element.dataset.kind = next?.kind ?? "";
    this.element.replaceChildren(...(next ? [urdu(next.urdu, "painted"), el("p", { class: "english" }, next.english)] : []));
  }

  private choose(): Announcement | null {
    const { phase, phaseTime, round, result, isCalling } = this.match;
    if (phase === "intro") {
      if (isCalling) return { kind: "fight", urdu: "لڑو!", english: "Fight!" };
      return { kind: "round", urdu: `راؤنڈ ${toUrdu(round)}`, english: `Round ${round}` };
    }
    if (phase !== "roundOver" || !result) return null;
    if (phaseTime < 62) {
      if (result.by === "ko") return { kind: "ko", urdu: "ناک آؤٹ", english: "K.O." };
      return { kind: "time", urdu: "وقت ختم", english: "Time up" };
    }
    if (result.winner === null) return { kind: "draw", urdu: "مقابلہ برابر", english: "Draw" };
    const { name, urduName } = this.names[result.winner];
    return { kind: "winner", urdu: urduName, english: `${name} wins the round` };
  }
}

export function toUrdu(number: number): string {
  return [...String(number)].map((digit) => URDU_DIGITS[Number(digit)] ?? digit).join("");
}
