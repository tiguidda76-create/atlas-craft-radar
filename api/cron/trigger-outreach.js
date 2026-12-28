export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const cronSecret = (process.env.CRON_SECRET || '').trim();
  const authHeader = req.headers.authorization || '';
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const ghToken = (process.env.GITHUB_WORKFLOW_TOKEN || '').trim();
  if (!ghToken) {
    return res.status(500).json({ error: 'GITHUB_WORKFLOW_TOKEN is not configured' });
  }

  const dryRun = String(req.query?.dry_run || '').toLowerCase() === 'true';
  const owner = 'tiguidda76-create';
  const repo = 'atlas-craft-radar';
  const workflow = 'outreach-autopilot.yml';

  try {
    const resp = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/actions/workflows/${workflow}/dispatches`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ghToken}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'Content-Type': 'application/json',
          'User-Agent': 'atlas-craft-radar-vercel-schedule',
        },
        body: JSON.stringify({
          ref: 'main',
          inputs: {
            channel: 'both',
            dry_run: dryRun,
            test_self: false,
            limit_email: '',
            limit_wa: '',
            warmup_mode: 'true',
          },
        }),
      }
    );

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      return res.status(502).json({
        triggered: false,
        githubStatus: resp.status,
        error: errText.slice(0, 300),
      });
    }

    return res.status(200).json({
      triggered: true,
      repo: `${owner}/${repo}`,
      workflow,
      dryRun,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({ triggered: false, error: err.message });
  }
}
