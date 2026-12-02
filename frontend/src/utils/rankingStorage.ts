
export type RankingEntry = {
  id: string;
  name: string;
  score: number;
  createdAt: number;
  answer?: number;
  actual?: number;
  difference?: number;
};

const STORAGE_KEY = "nekokan-ranking";

// 保存済みのランキングを読み込む
export function loadRanking(): RankingEntry[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);

    if (!data) {
      return [];
    }

    const parsed: unknown = JSON.parse(data);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(
      (entry): entry is RankingEntry =>
        typeof entry === "object" &&
        entry !== null &&
        typeof entry.id === "string" &&
        typeof entry.name === "string" &&
        typeof entry.score === "number" &&
        Number.isFinite(entry.score) &&
        typeof entry.createdAt === "number"
    );
  } catch {
    return [];
  }
}

// 新しい体験結果を保存する
export function saveRanking(
  name: string,
  score: number,
  answer: number,
  actual: number
): RankingEntry {
  const newEntry: RankingEntry = {
    id: typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
          n.toString(16).padStart(8, "0")
        ).join(""),
    name: name.trim(),
    score: score,
    createdAt: Date.now(),
    answer,
    actual,
    difference: Math.abs(answer - actual),
  };

  const ranking = loadRanking();

  ranking.push(newEntry);

  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(ranking)
  );

  return newEntry;
}

// 点数が高い順に並べる
export function getSortedRanking(): RankingEntry[] {
  return loadRanking().sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }

    return a.createdAt - b.createdAt;
  });
}

// 展示終了後などに記録をリセットする
export function clearRanking(): void {
  localStorage.removeItem(STORAGE_KEY);
}


// Excelで数式として実行されないように文字列を保護する。
function csvCell(value: string | number | undefined): string {
  if (value === undefined) return "";
  let text = String(value);
  if (typeof value === "string" && (/^[\s\u0000-\u001f]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text))) {
    text = "'" + text;
  }
  return '"' + text.replace(/"/g, '""') + '"';
}

export function downloadRankingCsv(): void {
  const header = ["ID", "ニックネーム", "体験日時", "スコア", "回答回数", "実測回数", "誤差"];
  const rows = loadRanking().map(entry => [
    entry.id,
    entry.name,
    Number.isFinite(entry.createdAt) && !Number.isNaN(new Date(entry.createdAt).getTime())
      ? new Date(entry.createdAt).toISOString() : undefined,
    entry.score,
    entry.answer,
    entry.actual,
    entry.difference,
  ]);
  const csv = [header, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "nekokan_results_" + new Date().toISOString().slice(0, 10) + ".csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
