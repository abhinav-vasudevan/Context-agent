/**
 * Line diff (LCS on lines, trimmed common prefix/suffix first). Used for the
 * changed-line gutter, the inline diff view and +/- counts in Changes.
 */

export function diffLines(oldText = '', newText = '') {
  const a = oldText.split('\n');
  const b = newText.split('\n');
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) { endA--; endB--; }

  const midA = a.slice(start, endA + 1);
  const midB = b.slice(start, endB + 1);
  const ops = [];
  for (let i = 0; i < start; i++) ops.push({ type: 'same', text: b[i], newLine: i + 1 });

  if (midA.length * midB.length > 4_000_000) {
    // too big for LCS: treat the middle as replaced
    midA.forEach((t) => ops.push({ type: 'del', text: t }));
    midB.forEach((t, k) => ops.push({ type: 'add', text: t, newLine: start + k + 1 }));
  } else {
    const n = midA.length, m = midB.length;
    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--)
      for (let j = m - 1; j >= 0; j--)
        dp[i][j] = midA[i] === midB[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && midA[i] === midB[j]) { ops.push({ type: 'same', text: midB[j], newLine: start + j + 1 }); i++; j++; }
      else if (j < m && (i >= n || dp[i][j + 1] >= dp[i + 1][j])) { ops.push({ type: 'add', text: midB[j], newLine: start + j + 1 }); j++; }
      else { ops.push({ type: 'del', text: midA[i] }); i++; }
    }
  }
  for (let k = endB + 1; k < b.length; k++) ops.push({ type: 'same', text: b[k], newLine: k + 1 });
  return ops;
}

/** Per new-line marks for the gutter: Map(lineNo -> 'added'|'changed'), plus counts. */
export function lineMarks(oldText, newText) {
  const ops = diffLines(oldText, newText);
  const marks = new Map();
  let added = 0, removed = 0;
  for (let k = 0; k < ops.length; k++) {
    const op = ops[k];
    if (op.type === 'add') {
      added++;
      const prevDel = ops[k - 1]?.type === 'del' || ops[k + 1]?.type === 'del';
      marks.set(op.newLine, prevDel ? 'changed' : 'added');
    } else if (op.type === 'del') removed++;
  }
  return { marks, added, removed, ops };
}
