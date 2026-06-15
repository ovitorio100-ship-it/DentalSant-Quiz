/* ==========================================================================
   LOGICAL MOTOR - INTERACTIVE FUNNEL
   Dental Santé - Clínica Odontológica Premium
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    
    // --- CONFIGURAÇÕES DO FUNIL ---
    const CONFIG = {
        // Insira a URL do seu Webhook (Zapier, Make, CRM, ActiveCampaign, etc.) aqui
        webhookUrl: 'https://webhook.site/placeholder-url-change-me', 
        
        // Número de WhatsApp da clínica (com código do país e DDD - apenas números)
        clinicWhatsApp: '5511999999999', 
        
        // URL base do WhatsApp via AI Atende
        whatsappBaseUrl: 'https://s.aiatende.dev.br/dentalsantelp',
        
        // Mensagens personalizadas para o WhatsApp com base na qualificação do Lead
        whatsappMessages: {
            'Lead_AAA': 'Olá! Fiz a avaliação estética online e gostaria de agendar minha consulta presencial na Dental Santé. Meu perfil foi qualificado para o Projeto Estético Premium. Minha preferência é [DIA] no período da [PERIODO].',
            'Lead_Bom': 'Olá! Fiz a avaliação estética online e gostaria de agendar minha consulta presencial na Dental Santé. Minha preferência é [DIA] no período da [PERIODO].',
            'Desqualificado': 'Olá! Fiz a avaliação estética online e gostaria de agendar minha consulta presencial na Dental Santé.'
        },
        
        // Mensagem padrão para o WhatsApp
        whatsappMessage: 'Olá! Fiz a avaliação estética online e gostaria de agendar minha consulta presencial na Dental Santé.'
    };

    // --- ESTADO DO SIMULADOR ---
    const state = {
        currentStep: 0,
        totalSteps: 8,
        answers: {
            dor: '',
            atuacao: '',
            orcamento: '',
            data_preferida: 'O mais rápido possível',
            periodo_preferido: 'Manhã (08h às 12h)'
        },
        leadDetails: {
            name: '',
            email: '',
            phone: ''
        },
        leadQualification: 'Desqualificado', // Default fallback
        utmParams: {}
    };

    // --- ELEMENTOS DO DOM ---
    const form = document.getElementById('funnel-form');
    const quizHeader = document.getElementById('quiz-header');
    const stepIndicator = document.getElementById('step-indicator');
    const progressBarFill = document.getElementById('progress-bar-fill');
    const btnBack = document.getElementById('btn-back');
    const btnStart = document.getElementById('btn-start');
    const btnContinueClinic = document.getElementById('btn-continue-clinic');
    const btnContinueBeforeAfter = document.getElementById('btn-continue-beforeafter');
    const inputPhone = document.getElementById('lead-phone');
    
    // Botão de Enviar Dados (Tela 6)
    const btnSubmit = document.getElementById('btn-submit');
    const btnSubmitText = document.getElementById('btn-submit-text');
    const btnSubmitIcon = document.getElementById('btn-submit-icon');
    const submitLoader = document.getElementById('submit-loader');
    
    // Botão de Agendamento Final (Tela 7)
    const btnConfirmBooking = document.getElementById('btn-confirm-booking');
    const btnBookingIcon = document.getElementById('btn-booking-icon');
    const bookingLoader = document.getElementById('booking-loader');
    
    const btnWhatsappRedirect = document.getElementById('btn-whatsapp-redirect');

    // Mapeamento dos passos com progresso (Etapas 1 a 7)
    const totalQuestionSteps = 7;

    // --- INICIALIZAÇÃO ---
    init();

    function init() {
        captureUTMs();
        setupEventListeners();
        setupBeforeAfterSlider();
        setupNextDaysGenerator();
        setupPhoneMask();
        
        // Dispara visualização inicial no DataLayer
        pushToDataLayer({ event: 'quiz_view' });
    }

    // --- CAPTURA DE PARÂMETROS UTM ---
    function captureUTMs() {
        const urlParams = new URLSearchParams(window.location.search);
        const utms = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
        
        utms.forEach(utm => {
            if (urlParams.has(utm)) {
                state.utmParams[utm] = urlParams.get(utm);
            }
        });
        
        if (Object.keys(state.utmParams).length > 0) {
            sessionStorage.setItem('funnel_utms', JSON.stringify(state.utmParams));
        } else {
            const savedUtms = sessionStorage.getItem('funnel_utms');
            if (savedUtms) {
                state.utmParams = JSON.parse(savedUtms);
            }
        }
    }

    // --- CONFIGURAÇÃO DO SLIDER ANTES & DEPOIS ---
    function setupBeforeAfterSlider() {
        const slider = document.getElementById('before-after-slider');
        const beforeImg = document.getElementById('slider-before-img');
        const handle = document.getElementById('slider-handle');
        
        if (!slider || !beforeImg || !handle) return;
        
        let isDragging = false;
        
        const updateSlider = (clientX) => {
            const rect = slider.getBoundingClientRect();
            const x = clientX - rect.left;
            let pct = (x / rect.width) * 100;
            
            // Limita o arraste entre 0% e 100%
            if (pct < 0) pct = 0;
            if (pct > 100) pct = 100;
            
            // Aplica corte e move alça
            beforeImg.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
            handle.style.left = `${pct}%`;
        };
        
        // Eventos de Mouse
        slider.addEventListener('mousedown', (e) => {
            isDragging = true;
            updateSlider(e.clientX);
        });
        
        window.addEventListener('mouseup', () => {
            isDragging = false;
        });
        
        window.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            updateSlider(e.clientX);
        });
        
        // Eventos Touch (Mobile)
        slider.addEventListener('touchstart', (e) => {
            isDragging = true;
            if (e.touches.length > 0) {
                updateSlider(e.touches[0].clientX);
            }
        });
        
        window.addEventListener('touchend', () => {
            isDragging = false;
        });
        
        window.addEventListener('touchmove', (e) => {
            if (!isDragging) return;
            if (e.touches.length > 0) {
                updateSlider(e.touches[0].clientX);
            }
        });
    }

    // --- GERADOR DINÂMICO DOS PRÓXIMOS DIAS ÚTEIS (PULA DOMINGO) ---
    function setupNextDaysGenerator() {
        const daySelector = document.getElementById('day-selector-grid');
        if (!daySelector) return;
        
        daySelector.innerHTML = ''; // Limpa conteúdo estático
        
        // 1. Adiciona opção 'O mais rápido possível'
        const urgentCard = document.createElement('label');
        urgentCard.className = 'booking-card';
        urgentCard.innerHTML = `
            <input type="radio" name="data_preferida" value="O mais rápido possível" checked required>
            <div class="booking-card-content">
                <span class="booking-primary-text">O quanto antes</span>
                <span class="booking-sub-text">Prioridade Máxima</span>
            </div>
        `;
        daySelector.appendChild(urgentCard);
        
        // 2. Calcula os próximos 3 dias úteis (pulando domingos)
        let daysAdded = 0;
        let currentDate = new Date();
        const weekdayNames = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
        const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        
        while (daysAdded < 3) {
            currentDate.setDate(currentDate.getDate() + 1); // Avança 1 dia
            const dayOfWeek = currentDate.getDay();
            
            // Pula domingos
            if (dayOfWeek === 0) continue;
            
            const dayName = weekdayNames[dayOfWeek];
            const dateString = `${currentDate.getDate().toString().padStart(2, '0')}/${monthNames[currentDate.getMonth()]}`;
            const fullValue = `${dayName}-feira, ${currentDate.getDate().toString().padStart(2, '0')}/${(currentDate.getMonth() + 1).toString().padStart(2, '0')}`;
            
            const dateCard = document.createElement('label');
            dateCard.className = 'booking-card';
            dateCard.innerHTML = `
                <input type="radio" name="data_preferida" value="${fullValue}">
                <div class="booking-card-content">
                    <span class="booking-primary-text">${dayName}</span>
                    <span class="booking-sub-text">${dateString}</span>
                </div>
            `;
            
            daySelector.appendChild(dateCard);
            daysAdded++;
        }
    }

    // --- CONFIGURAÇÃO DE EVENTOS DE CLIQUE ---
    function setupEventListeners() {
        // Iniciar
        if (btnStart) {
            btnStart.addEventListener('click', () => {
                pushToDataLayer({ event: 'quiz_start' });
                goToStep(1, 'next');
            });
        }

        // Continuar Clínica (Tela 2 -> Tela 3)
        if (btnContinueClinic) {
            btnContinueClinic.addEventListener('click', () => {
                goToStep(3, 'next');
            });
        }

        // Continuar Antes & Depois (Tela 3 -> Tela 4)
        if (btnContinueBeforeAfter) {
            btnContinueBeforeAfter.addEventListener('click', () => {
                goToStep(4, 'next');
            });
        }

        // Voltar
        if (btnBack) {
            btnBack.addEventListener('click', () => {
                if (state.currentStep > 1) {
                    goToStep(state.currentStep - 1, 'prev');
                } else if (state.currentStep === 1) {
                    goToStep(0, 'prev');
                }
            });
        }

        // Avanço automático ao selecionar rádio (Telas 1, 4 e 5)
        const radioCards = document.querySelectorAll('.option-card input[type="radio"]');
        radioCards.forEach(radio => {
            radio.addEventListener('change', (e) => {
                const stepElement = e.target.closest('.quiz-step');
                const stepNum = parseInt(stepElement.dataset.step);
                
                // Grava a resposta no estado
                const fieldName = e.target.name;
                state.answers[fieldName] = e.target.value;

                // Lógica condicional da Tela 5 (Orçamento)
                if (fieldName === 'orcamento') {
                    const qualification = e.target.dataset.qualification;
                    state.leadQualification = qualification;
                }

                // Delay para feedback visual
                setTimeout(() => {
                    if (stepNum === 1) {
                        goToStep(2, 'next'); // Dor -> Clínica
                    } else if (stepNum === 4) {
                        goToStep(5, 'next'); // Atuação -> Orçamento
                    } else if (stepNum === 5) {
                        goToStep(6, 'next'); // Orçamento -> Captura VIP
                    }
                }, 380);
            });
        });

        // Formulário de Captura VIP (Tela 6 -> Tela 7)
        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                
                if (state.currentStep === 6) {
                    const isValid = validateStep6();
                    if (isValid) {
                        // Grava os dados do lead
                        state.leadDetails.name = document.getElementById('lead-name').value.trim();
                        state.leadDetails.email = document.getElementById('lead-email').value.trim();
                        state.leadDetails.phone = inputPhone.value.trim();
                        
                        // Avança para o pré-agendamento (Tela 7)
                        goToStep(7, 'next');
                    }
                }
            });
        }

        // Confirmação de Agendamento Final (Tela 7 -> Tela 8)
        if (btnConfirmBooking) {
            btnConfirmBooking.addEventListener('click', async () => {
                // Captura as preferências de data e período
                const selectedDay = document.querySelector('input[name="data_preferida"]:checked');
                const selectedPeriod = document.querySelector('input[name="periodo_preferido"]:checked');
                
                if (selectedDay) state.answers.data_preferida = selectedDay.value;
                if (selectedPeriod) state.answers.periodo_preferido = selectedPeriod.value;

                await handleLeadSubmission();
            });
        }
    }

    // --- NAVEGAÇÃO ENTRE PASSOS (TRANSITIONS SPA) ---
    function goToStep(targetStepIndex, direction = 'next') {
        const currentStepEl = document.querySelector(`.quiz-step[data-step="${state.currentStep}"]`);
        const targetStepEl = document.querySelector(`.quiz-step[data-step="${targetStepIndex}"]`);

        if (!targetStepEl) return;

        if (currentStepEl) {
            currentStepEl.classList.remove('active', 'slide-in-right', 'slide-in-left');
        }

        targetStepEl.classList.add('active');
        
        if (direction === 'next') {
            targetStepEl.classList.add('slide-in-right');
        } else {
            targetStepEl.classList.add('slide-in-left');
        }

        // Atualiza estado
        state.currentStep = targetStepIndex;

        // Gerencia exibição do Header (Barra de progresso)
        if (targetStepIndex === 0 || targetStepIndex === 8) {
            quizHeader.style.display = 'none';
        } else {
            quizHeader.style.display = 'block';
            updateProgressBar(targetStepIndex);
        }

        // Dispara evento no DataLayer do GTM
        pushToDataLayer({
            event: `quiz_step_${targetStepIndex}`,
            quiz_step_name: getStepName(targetStepIndex)
        });
    }

    // --- ATUALIZAR BARRA DE PROGRESSO ---
    function updateProgressBar(stepIndex) {
        let displayStep = stepIndex;
        
        if (displayStep < 1) displayStep = 1;
        if (displayStep > totalQuestionSteps) displayStep = totalQuestionSteps;

        // Calcula porcentagem baseada em 7 etapas ativas
        const percentage = ((displayStep - 1) / (totalQuestionSteps - 1)) * 100;
        
        progressBarFill.style.width = `${percentage}%`;
        stepIndicator.textContent = `Etapa ${displayStep} de ${totalQuestionSteps}`;
    }

    function getStepName(stepIndex) {
        switch(stepIndex) {
            case 0: return 'Entrada';
            case 1: return 'Identificacao da Dor';
            case 2: return 'Apresentacao Clinica';
            case 3: return 'Antes e Depois';
            case 4: return 'Atuacao Profissional';
            case 5: return 'Expectativa Orcamento';
            case 6: return 'Captura VIP';
            case 7: return 'Pre-Agendamento';
            case 8: return 'Obrigado';
            default: return 'Desconhecido';
        }
    }

    // --- MÁSCARA DO WHATSAPP BRASILEIRO (+55) ---
    function setupPhoneMask() {
        if (!inputPhone) return;

        inputPhone.addEventListener('input', (e) => {
            let val = e.target.value;
            let clean = val.replace(/\D/g, '');
            
            if (clean.length === 0) {
                e.target.value = '';
                return;
            }

            if (!clean.startsWith('55')) {
                clean = '55' + clean;
            }

            clean = clean.substring(0, 13);
            let formatted = '+55';
            
            if (clean.length > 2) {
                formatted += ' (' + clean.substring(2, 4);
                if (clean.length > 4) {
                    formatted += ') ';
                    let numberPart = clean.substring(4);
                    if (numberPart.length > 5) {
                        formatted += numberPart.substring(0, 5) + '-' + numberPart.substring(5, 9);
                    } else {
                        formatted += numberPart;
                    }
                }
            }
            e.target.value = formatted;
        });

        inputPhone.addEventListener('focus', (e) => {
            if (e.target.value === '') {
                e.target.value = '+55 ';
            }
        });

        inputPhone.addEventListener('blur', (e) => {
            if (e.target.value.trim() === '+55') {
                e.target.value = '';
            }
        });
    }

    // --- VALIDAÇÃO DA CAPTURA VIP (Tela 6) ---
    function validateStep6() {
        let isValid = true;
        
        const inputName = document.getElementById('lead-name');
        const inputEmail = document.getElementById('lead-email');
        
        const errorName = document.getElementById('error-lead-name');
        const errorEmail = document.getElementById('error-lead-email');
        const errorPhone = document.getElementById('error-lead-phone');

        const nameVal = inputName.value.trim();
        const nameParts = nameVal.split(/\s+/);
        if (nameVal === '' || nameParts.length < 2 || nameParts[1].length < 2) {
            showInputError(inputName, errorName);
            isValid = false;
        } else {
            clearInputError(inputName, errorName);
        }

        const emailVal = inputEmail.value.trim();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(emailVal)) {
            showInputError(inputEmail, errorEmail);
            isValid = false;
        } else {
            clearInputError(inputEmail, errorEmail);
        }

        const phoneVal = inputPhone.value.trim();
        const cleanPhone = phoneVal.replace(/\D/g, '');
        if (cleanPhone.length < 12 || cleanPhone.length > 13) {
            showInputError(inputPhone, errorPhone);
            isValid = false;
        } else {
            clearInputError(inputPhone, errorPhone);
        }

        return isValid;
    }

    function showInputError(inputEl, errorEl) {
        inputEl.closest('.form-group').classList.add('has-error');
        errorEl.style.display = 'block';
    }

    function clearInputError(inputEl, errorEl) {
        inputEl.closest('.form-group').classList.remove('has-error');
        errorEl.style.display = 'none';
    }

    // --- SUBMISSÃO E INTEGRAÇÃO DO LEAD ---
    async function handleLeadSubmission() {
        setBookingLoadingState(true);

        // Estrutura o payload completo do lead
        const leadPayload = {
            nome: state.leadDetails.name,
            email: state.leadDetails.email,
            whatsapp: state.leadDetails.phone,
            classificacao: state.leadQualification,
            respostas: {
                queixa_principal: state.answers.dor,
                area_atuacao: state.answers.atuacao,
                expectativa_investimento: state.answers.orcamento
            },
            agendamento: {
                data_preferida: state.answers.data_preferida,
                periodo_preferido: state.answers.periodo_preferido
            },
            dispositivo: {
                userAgent: navigator.userAgent,
                language: navigator.language,
                screenResolution: `${window.screen.width}x${window.screen.height}`,
                referrer: document.referrer || 'Direto'
            },
            utm_parameters: state.utmParams,
            data_envio: new Date().toISOString()
        };

        // 1. DATA LAYER PUSH (Tracking)
        // Dispara o evento de lead com qualificação condicional e dados de agendamento
        pushToDataLayer({
            event: 'generate_lead',
            lead_qualification: state.leadQualification,
            lead_details: {
                area_atuacao: state.answers.atuacao,
                expectativa_investimento: state.answers.orcamento
            },
            booking_details: {
                data_preferida: state.answers.data_preferida,
                periodo_preferido: state.answers.periodo_preferido
            }
        });

        // 2. DISPARO DO WEBHOOK (CRM / Integradores)
        try {
            const response = await fetch(CONFIG.webhookUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(leadPayload)
            });

            if (!response.ok) {
                console.warn('Webhook retornou código de erro:', response.status);
            }
        } catch (error) {
            console.error('Falha no envio do Webhook:', error);
        }

        // Configura redirecionamento personalizado para o WhatsApp
        setupWhatsAppRedirect();

        // Delay para animação fluida
        setTimeout(() => {
            setBookingLoadingState(false);
            goToStep(8, 'next'); // Vai para a Página de Obrigado (Tela 8)
        }, 850);
    }

    // --- CONTROLE DE LOADING NO BOTÃO DE AGENDAMENTO ---
    function setBookingLoadingState(isLoading) {
        if (isLoading) {
            btnConfirmBooking.disabled = true;
            btnConfirmBooking.querySelector('span').style.display = 'none';
            btnBookingIcon.style.display = 'none';
            bookingLoader.style.display = 'block';
        } else {
            btnConfirmBooking.disabled = false;
            btnConfirmBooking.querySelector('span').style.display = 'inline';
            btnBookingIcon.style.display = 'inline';
            bookingLoader.style.display = 'none';
        }
    }

    // --- CONFIGURAÇÃO DO REDIRECIONAMENTO DINÂMICO PARA WHATSAPP ---
    function setupWhatsAppRedirect() {
        const leadName = state.leadDetails.name;
        const firstName = leadName.split(' ')[0];
        
        let msgTemplate = CONFIG.whatsappMessages[state.leadQualification] || CONFIG.whatsappMessages['Desqualificado'];
        
        let personalizedMessage = msgTemplate
            .replace('[DIA]', state.answers.data_preferida)
            .replace('[PERIODO]', state.answers.periodo_preferido);

        if (firstName) {
            personalizedMessage = `Olá! Sou a/o ${firstName}. ${personalizedMessage}`;
        }
        
        const encodedMessage = encodeURIComponent(personalizedMessage);
        const waUrl = `https://s.aiatende.dev.br/dentalsantelp?text=${encodedMessage}`;
        
        if (btnWhatsappRedirect) {
            btnWhatsappRedirect.href = waUrl;
        }
    }

    // --- PUSH AUXILIAR AO DATALAYER ---
    function pushToDataLayer(payload) {
        if (window.dataLayer && typeof window.dataLayer.push === 'function') {
            window.dataLayer.push(payload);
        } else {
            console.log('[GTM DataLayer Simulation]:', payload);
        }
    }
});
