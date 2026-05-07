export const config = { runtime: 'edge' };

export default async function handler(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      }
    });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  try {
    const { transcript, options } = await req.json();

    const parts = [];
    if (options?.summary !== false) parts.push('"summary": "2-3 sentence overview of the meeting"');
    if (options?.actions !== false) parts.push('"actions": [{"task":"string","owner":"string","deadline":"string","priority":"urgent|normal|low"}]');
    if (options?.decisions) parts.push('"decisions": ["string array of key decisions made"]');
    if (options?.email !== false) parts.push('"email": {"subject":"string","body":"string - professional follow up email"}');

    const prompt = `You are a professional meeting notes AI. Analyze this transcript and return ONLY valid JSON:
{
  ${parts.join(',\n  ')}
}
Extract ALL action items with real owner names and specific deadlines.
Return ONLY raw JSON - no markdown, no explanation.

Transcript:
${transcript}`;

    const aiRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1500,
        messages: [{ role: 'user', content: prompt }]
      })
    });

    const aiData = await aiRes.json();
    const text = aiData.content?.map(b => b.text || '').join('') || '';
    const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());

    return new Response(JSON.stringify({ result: parsed }), {
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    });
  }
}
