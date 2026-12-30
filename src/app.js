const form = document.querySelector("#questionForm");
const input = document.querySelector("#questionInput");
const micButton = document.querySelector("#micButton");
const voiceStatus = document.querySelector("#voiceStatus");
const answerCard = document.querySelector("#answerCard");
const answerText = document.querySelector("#answerText");
const sendButton = document.querySelector("#sendButton");

let latest = 0;
let pending;

async function ask(question) {
  const clean = question.trim();
  if (!clean) return;
  const sequence = ++latest;
  pending?.abort();
  pending = new AbortController();
  answerCard.hidden = false;
  answerText.textContent = "Estou consultando as informações para responder...";
  sendButton.disabled = true;
  if ("speechSynthesis" in window) speechSynthesis.cancel();

  try {
    const response = await fetch("/.netlify/functions/assist", {
      method: "POST",
      signal: pending.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: clean })
    });
    const data = await response.json().catch(() => ({}));
    if (sequence !== latest) return;
    if (!response.ok) throw new Error(data.error || "Não foi possível obter uma resposta agora.");
    if (!data?.answer?.trim()) throw new Error("Resposta vazia. Tente novamente.");
    answerText.textContent = data.answer;
  } catch (error) {
    if (sequence !== latest) return;
    answerText.textContent = error.message || "Ocorreu um erro. Tente novamente em instantes.";
  } finally {
    if (sequence === latest) sendButton.disabled = false;
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  ask(input.value);
});

document.querySelectorAll("[data-question]").forEach(button => {
  button.addEventListener("click", () => {
    input.value = button.dataset.question;
    ask(input.value);
  });
});

document.querySelector("#speakButton").addEventListener("click", () => {
  if (!("speechSynthesis" in window) || !answerText.textContent) {
    voiceStatus.textContent = "A leitura em voz alta não está disponível neste navegador.";
    return;
  }
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(answerText.textContent);
  utterance.lang = "pt-BR";
  utterance.rate = 0.96;
  speechSynthesis.speak(utterance);
});

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  const recognition = new SpeechRecognition();
  recognition.lang = "pt-BR";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  micButton.addEventListener("click", () => {
    try {
      recognition.start();
      micButton.classList.add("listening");
      voiceStatus.textContent = "Estou ouvindo... pode falar.";
    } catch {
      voiceStatus.textContent = "Aguarde um instante e tente novamente.";
    }
  });
  recognition.onresult = event => {
    input.value = event.results[0][0].transcript;
    voiceStatus.textContent = "Comando reconhecido. Preparando resposta...";
    micButton.classList.remove("listening");
    ask(input.value);
  };
  recognition.onerror = () => {
    voiceStatus.textContent = "Não consegui reconhecer. Verifique a permissão do microfone ou digite sua pergunta.";
    micButton.classList.remove("listening");
  };
  recognition.onend = () => micButton.classList.remove("listening");
} else {
  micButton.disabled = true;
  micButton.title = "Reconhecimento de voz não suportado neste navegador";
  micButton.style.opacity = ".55";
  voiceStatus.textContent = "Reconhecimento de voz indisponível neste navegador. Você ainda pode digitar.";
}

document.querySelector("#speakButton").addEventListener("click", () => {});
