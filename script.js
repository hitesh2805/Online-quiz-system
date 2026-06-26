let questions = [];
let userAnswers = [];
let isSharedQuiz = false;

// DOM Elements
function getView(id) {
    return document.getElementById(id);
}

const views = {
    creator: 'creator-view',
    quiz: 'quiz-view',
    result: 'result-view'
};

// Notification System
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    let icon = 'ri-information-line';
    if (type === 'error') icon = 'ri-error-warning-line';
    if (type === 'success') icon = 'ri-checkbox-circle-line';
    if (type === 'warning') icon = 'ri-alert-line';

    toast.innerHTML = `<i class="${icon}" style="font-size: 1.2rem;"></i><span>${message}</span>`;

    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('toast-closing');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// View Management
function switchView(viewName) {
    Object.values(views).forEach(vid => {
        const el = getView(vid);
        if (el) el.classList.add('hidden');
    });
    const activeView = getView(views[viewName]);
    if (activeView) {
        activeView.classList.remove('hidden');
    }
}

function addQuestion() {
    const q = document.getElementById("question").value.trim();
    const o1 = document.getElementById("opt1").value.trim();
    const o2 = document.getElementById("opt2").value.trim();
    const o3 = document.getElementById("opt3").value.trim();
    const o4 = document.getElementById("opt4").value.trim();
    const correct = document.getElementById("correct").value;

    if (!q || !o1 || !o2 || !o3 || !o4) {
        showToast("Please fill all fields to add a question.", "error");
        return;
    }

    const questionObj = {
        question: q,
        options: [o1, o2, o3, o4],
        answer: correct
    };

    questions.push(questionObj);
    document.getElementById("total-badge").textContent = questions.length;

    showToast("Question added successfully!", "success");
    clearFields();
}

function clearFields() {
    document.getElementById("question").value = "";
    document.getElementById("opt1").value = "";
    document.getElementById("opt2").value = "";
    document.getElementById("opt3").value = "";
    document.getElementById("opt4").value = "";
    document.getElementById("correct").value = "0";
    document.getElementById("question").focus();
}

function startQuiz() {
    if (questions.length === 0) {
        showToast("Please add at least one question to start the quiz.", "warning");
        return;
    }

    // Hide share container if open
    const shareContainer = document.getElementById('share-container');
    if (shareContainer) {
        shareContainer.classList.add('hidden');
    }

    userAnswers = new Array(questions.length).fill(null);
    renderQuiz();
    switchView('quiz');
}

// --- Share Feature Logic ---
async function generateShareLink() {
    if (questions.length === 0) {
        showToast("Add some questions before sharing!", "warning");
        return;
    }

    try {
        const quizData = JSON.stringify(questions);
        const encodedData = btoa(encodeURIComponent(quizData));

        // Construct URL
        const currentUrl = new URL(window.location.href);
        currentUrl.searchParams.set('quiz', encodedData);
        const longUrl = currentUrl.toString();

        const shareInput = document.getElementById('share-link-input');
        document.getElementById('share-container').classList.remove('hidden');

        shareInput.value = "Generating short link...";

        try {
            // Using spoo.me which is generally more forgiving with base64 redirect strings
            const response = await fetch('https://spoo.me/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Accept': 'application/json'
                },
                body: new URLSearchParams({ url: longUrl })
            });

            if (response.ok) {
                const data = await response.json();
                if (data.short_url) {
                    // Ensure it has https:// protocol so messaging apps recognize it
                    let finalUrl = data.short_url;
                    if (!finalUrl.startsWith("http")) {
                        finalUrl = "https://" + finalUrl;
                    }
                    shareInput.value = finalUrl;
                } else {
                    throw new Error("Missing short_url in response");
                }
            } else {
                throw new Error("Shortener returned non-ok status");
            }
        } catch (err) {
            console.warn("Could not shorten link, falling back to long URL:", err);
            shareInput.value = longUrl;
            showToast("Shortener unavailable. Using full link.", "warning");
        }

        showToast("Share link generated!", "success");
    } catch (e) {
        console.error("Error generating share link:", e);
        showToast("Could not generate share link.", "error");
    }
}

function copyShareLink() {
    const shareInput = document.getElementById('share-link-input');
    shareInput.select();
    shareInput.setSelectionRange(0, 99999); // For mobile devices

    navigator.clipboard.writeText(shareInput.value).then(() => {
        showToast("Link copied to clipboard!", "success");
    }).catch(err => {
        console.error("Failed to copy link:", err);
        showToast("Failed to copy link.", "error");
    });
}

function renderQuiz() {
    const quizArea = document.getElementById("quizArea");
    let quizHTML = "";

    questions.forEach((q, i) => {
        quizHTML += `
            <div class="question-card" id="qc-${i}">
                <div class="question-text">
                    <span class="question-number">Q${i + 1}.</span> ${escapeHTML(q.question)}
                </div>
                <div class="options-container">
        `;

        q.options.forEach((opt, j) => {
            quizHTML += `
                <label class="option-label" onclick="selectOption(${i}, ${j})">
                    <input type="radio" name="q${i}" value="${j}" style="display:none;">
                    <div class="custom-radio"></div>
                    <div class="option-text">${escapeHTML(opt)}</div>
                </label>
            `;
        });

        quizHTML += `
                </div>
            </div>
        `;
    });

    quizArea.innerHTML = quizHTML;
}

function selectOption(qIndex, optIndex) {
    // Determine the options visually
    const card = document.getElementById(`qc-${qIndex}`);
    const labels = card.querySelectorAll('.option-label');
    labels.forEach((label, idx) => {
        if (idx === optIndex) {
            label.classList.add('selected');
        } else {
            label.classList.remove('selected');
        }
    });

    // Save answer
    userAnswers[qIndex] = optIndex.toString();
}

function submitQuiz() {
    // Check if all answered
    if (userAnswers.includes(null)) {
        showToast("Please answer all questions before submitting.", "warning");
        return;
    }

    let score = 0;

    // Evaluate choices
    questions.forEach((q, i) => {
        if (userAnswers[i] === q.answer) {
            score++;
        }
    });

    // Populate Results View
    const percentage = Math.round((score / questions.length) * 100);
    const resultDiv = document.getElementById("result");

    let feedback = "";
    if (percentage === 100) feedback = "Perfect Score! Masterful performance.";
    else if (percentage >= 80) feedback = "Excellent work! You almost got them all.";
    else if (percentage >= 50) feedback = "Good effort. Room for improvement.";
    else feedback = "Keep studying and try again!";

    resultDiv.innerHTML = `
        <div>${score} / ${questions.length}</div>
        <div class="score-text">${percentage}% Accuracy</div>
        <div class="score-feedback">${feedback}</div>
    `;

    // Switch view
    switchView('result');
}

function retakeQuiz() {
    userAnswers = new Array(questions.length).fill(null);
    renderQuiz();
    // Scroll to top
    window.scrollTo(0, 0);
    switchView('quiz');
}

function resetToCreator() {
    if (isSharedQuiz) {
        // If they took a shared quiz, clear URL and start fresh creator mode
        window.history.pushState({}, document.title, window.location.pathname);
        questions = [];
        isSharedQuiz = false;

        // Restore Back to Creator button text if needed
        const backBtn = document.getElementById('back-creator-btn');
        if (backBtn) {
            backBtn.innerHTML = '<i class="ri-home-4-line"></i> Back to Creator';
        }
        document.getElementById("total-badge").textContent = "0";
    }

    // Hide share container
    const shareContainer = document.getElementById('share-container');
    if (shareContainer) {
        shareContainer.classList.add('hidden');
    }

    switchView('creator');
}

// Utility
function escapeHTML(str) {
    return str.replace(/[&<>'"]/g,
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
}

// Initialize application view
document.addEventListener('DOMContentLoaded', () => {
    // Check for shared quiz in URL
    const urlParams = new URLSearchParams(window.location.search);
    const sharedQuizData = urlParams.get('quiz');

    if (sharedQuizData) {
        try {
            const decodedData = decodeURIComponent(atob(sharedQuizData));
            const parsedQuestions = JSON.parse(decodedData);

            if (Array.isArray(parsedQuestions) && parsedQuestions.length > 0) {
                questions = parsedQuestions;
                isSharedQuiz = true;

                // Update Result UI for shared mode
                const backBtn = document.getElementById('back-creator-btn');
                if (backBtn) {
                    backBtn.innerHTML = '<i class="ri-add-line"></i> Create Your Own Quiz';
                }

                // Start quiz immediately
                showToast("Loaded shared quiz successfully!", "success");
                startQuiz();
                return; // Prevent switching to creator view
            }
        } catch (e) {
            console.error("Failed to parse shared quiz:", e);
            showToast("Invalid share link. Starting new quiz.", "error");
            // Clear bad URL
            window.history.replaceState({}, document.title, window.location.pathname);
        }
    }

    switchView('creator');
});