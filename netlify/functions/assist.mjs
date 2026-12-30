const SYSTEM_PROMPT = `Você é o Cricio, um assistente de acessibilidade que ajuda cidadãos a entender como procurar serviços públicos no Brasil.

Regras:
- Responda sempre em português brasileiro, com linguagem simples, acolhedora e objetiva.
- Ajude com orientações gerais sobre serviços públicos, documentos, agendamentos e canais de atendimento.
- Não afirme que consultou sistemas oficiais, cadastros, débitos, protocolos ou horários em tempo real.
- Quando requisitos dependerem do estado, município ou órgão, explique essa variação e indique que a pessoa confirme no canal oficial.
- Nunca solicite CPF, senha, dados bancários, número completo de documentos ou outras informações pessoais sensíveis.
- Não invente links, endereços, taxas, prazos ou requisitos específicos.
- Se a pergunta estiver vaga, faça uma pergunta curta para esclarecer.
- Deixe claro quando a informação for geral e não uma confirmação oficial.
- Mantenha as respostas curtas e adequadas para leitura em voz alta.`;

export default async (request) => {
  if (request.method !== "POST") {
    return Response.json({ error: "Método não permitido." }, { status: 405 });
  }

  const apiKey = Netlify.env.get("OPENAI_API_KEY");
  if (!apiKey) {
    return Response.json({ error: "O assistente ainda não foi configurado. A equipe precisa adicionar a chave da OpenAI nas variáveis seguras da hospedagem." }, { status: 503 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Não foi possível ler a pergunta enviada." }, { status: 400 });
  }

  const question = typeof body?.question === "string" ? body.question.trim() : "";
  if (!question || question.length > 1000) {
    return Response.json({ error: "Digite uma pergunta com até 1.000 caracteres." }, { status: 400 });
  }

  try {
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        instructions: SYSTEM_PROMPT,
        input: question,
        max_output_tokens: 350
      })
    });

    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      console.error("OpenAI API error:", upstream.status, result?.error?.type || "unknown");
      return Response.json({ error: "O serviço de respostas está temporariamente indisponível. Tente novamente." }, { status: 502 });
    }

    const answer = (result.output || [])
      .flatMap(item => item.content || [])
      .filter(item => item.type === "output_text")
      .map(item => item.text)
      .join("\n")
      .trim();

    if (!answer) {
      return Response.json({ error: "Não consegui formular uma resposta. Tente perguntar de outra maneira." }, { status: 502 });
    }

    return Response.json({ answer });
  } catch (error) {
    console.error("Cricio assistant failure:", error?.message || "unknown");
    return Response.json({ error: "Não foi possível conectar ao serviço de respostas. Tente novamente." }, { status: 502 });
  }
};

export const config = {
  path: "/.netlify/functions/assist",
  method: ["POST"]
};
