// 매일 아침 망각편지 집계를 디스코드로 보냄 (Vercel Cron이 호출)
// 필요한 환경변수: DISCORD_WEBHOOK_URL (필수), CRON_SECRET (선택 — 넣으면 Vercel Cron만 호출 가능)
const SUPABASE_URL = 'https://ybqiamjgjesuyzhyzyhm.supabase.co';
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlicWlhbWpnamVzdXl6aHl6eWhtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1OTcyNDcsImV4cCI6MjA5NTE3MzI0N30.IKDSAHD1puABFT-XDpI4QYr7ZbY65RpkAUvEvcdgZ0c';
const JAR_CAPACITY = 30; // index.html과 같게

async function rpc(name) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!r.ok) throw new Error(`${name} ${r.status}`);
  return Number(await r.json()) || 0;
}

const fmt = n => n.toLocaleString('ko-KR');

module.exports = async (req, res) => {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers['authorization'] || '';
  const ua = req.headers['user-agent'] || '';
  if (secret ? auth !== `Bearer ${secret}` : !ua.startsWith('vercel-cron')) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  const hook = process.env.DISCORD_WEBHOOK_URL;
  if (!hook) return res.status(500).json({ error: 'DISCORD_WEBHOOK_URL 없음' });

  const date = new Date().toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'short' });
  let content;
  try {
    const [total, chars] = await Promise.all([rpc('annyeong_total'), rpc('annyeong_chars')]);
    const full = Math.floor(total / JAR_CAPACITY);
    const inJar = total % JAR_CAPACITY;
    const avg = total ? Math.round(chars / total) : 0;
    content = [
      `📮 **망각편지 아침 집계** · ${date}`,
      `누적 **${fmt(total)}통** · 글자 ${fmt(chars)}자 (한 통 평균 ${avg}자)`,
      `🫙 가득 찬 병 ${full}병 · 지금 병 ${inJar}/${JAR_CAPACITY}통`,
    ].join('\n');
  } catch (e) {
    content = `⚠️ 망각편지 집계 조회 실패 (${date}): ${e.message}`;
  }
  const d = await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content }) });
  res.status(d.ok ? 200 : 502).json({ ok: d.ok });
};
