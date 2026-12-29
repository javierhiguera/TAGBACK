(() => {
    "use strict";

    const onReady = (callback) => {
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", callback, { once: true });
        } else {
            callback();
        }
    };

    onReady(() => {
        const $ = (selector, root = document) => root.querySelector(selector);
        const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const mobileMenuQuery = window.matchMedia("(max-width: 780px)");

        const canvas = $("#neural-canvas");

        if (canvas && !reducedMotion) {
            const vertexSource = `
                precision mediump float;
                attribute vec2 a_position;
                varying vec2 vUv;
                void main() {
                    vUv = 0.5 * (a_position + 1.0);
                    gl_Position = vec4(a_position, 0.0, 1.0);
                }
            `;

            const fragmentSource = `
                precision mediump float;
                varying vec2 vUv;
                uniform float u_time;
                uniform float u_ratio;
                uniform vec2 u_pointer_position;
                uniform vec3 u_color;
                uniform float u_speed;
                vec2 rotate(vec2 uv, float th) {
                    return mat2(cos(th), sin(th), -sin(th), cos(th)) * uv;
                }
                float neuro_shape(vec2 uv, float t, float p) {
                    vec2 sine_acc = vec2(0.0);
                    vec2 res = vec2(0.0);
                    float scale = 8.0;
                    for (int j = 0; j < 15; j++) {
                        uv = rotate(uv, 1.0);
                        sine_acc = rotate(sine_acc, 1.0);
                        vec2 layer = uv * scale + float(j) + sine_acc - t;
                        sine_acc += sin(layer) + 2.4 * p;
                        res += (0.5 + 0.5 * cos(layer)) / scale;
                        scale *= 1.2;
                    }
                    return res.x + res.y;
                }
                void main() {
                    vec2 uv = 0.5 * vUv;
                    uv.x *= u_ratio;
                    vec2 pointer = vUv - u_pointer_position;
                    pointer.x *= u_ratio;
                    float p = clamp(length(pointer), 0.0, 1.0);
                    p = 0.5 * pow(1.0 - p, 2.0);
                    float t = u_speed * u_time;
                    float noise = neuro_shape(uv, t, p);
                    noise = 1.2 * pow(noise, 3.0);
                    noise += pow(noise, 10.0);
                    noise = max(0.0, noise - 0.5);
                    noise *= 1.0 - length(vUv - 0.5);
                    gl_FragColor = vec4(u_color * noise, noise);
                }
            `;

            const gl = canvas.getContext("webgl", { alpha: true, antialias: true }) || canvas.getContext("experimental-webgl", { alpha: true, antialias: true });

            if (gl) {
                const compileShader = (source, type) => {
                    const shader = gl.createShader(type);
                    if (!shader) return null;
                    gl.shaderSource(shader, source);
                    gl.compileShader(shader);
                    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
                        gl.deleteShader(shader);
                        return null;
                    }
                    return shader;
                };

                const vertexShader = compileShader(vertexSource, gl.VERTEX_SHADER);
                const fragmentShader = compileShader(fragmentSource, gl.FRAGMENT_SHADER);
                let program = null;

                if (vertexShader && fragmentShader) {
                    program = gl.createProgram();
                    if (program) {
                        gl.attachShader(program, vertexShader);
                        gl.attachShader(program, fragmentShader);
                        gl.linkProgram(program);
                        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
                            gl.deleteProgram(program);
                            program = null;
                        }
                    }
                }

                if (vertexShader) gl.deleteShader(vertexShader);
                if (fragmentShader) gl.deleteShader(fragmentShader);

                if (program) {
                    const positionLocation = gl.getAttribLocation(program, "a_position");
                    const uniforms = {
                        time: gl.getUniformLocation(program, "u_time"),
                        ratio: gl.getUniformLocation(program, "u_ratio"),
                        pointer: gl.getUniformLocation(program, "u_pointer_position"),
                        color: gl.getUniformLocation(program, "u_color"),
                        speed: gl.getUniformLocation(program, "u_speed")
                    };
                    const vertices = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
                    const buffer = gl.createBuffer();
                    const pointer = { x: 0.5, y: 0.5 };
                    let frameId = 0;
                    let isVisible = !document.hidden;
                    let width = 0;
                    let height = 0;

                    gl.useProgram(program);
                    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
                    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
                    gl.enableVertexAttribArray(positionLocation);
                    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);
                    gl.uniform3f(uniforms.color, 139 / 255, 163 / 255, 199 / 255);
                    gl.uniform1f(uniforms.speed, 0.001);

                    const resize = () => {
                        const rect = canvas.getBoundingClientRect();
                        const ratio = Math.min(window.devicePixelRatio || 1, 2);
                        const nextWidth = Math.max(1, Math.round(rect.width * ratio));
                        const nextHeight = Math.max(1, Math.round(rect.height * ratio));
                        if (nextWidth === width && nextHeight === height) return;
                        width = nextWidth;
                        height = nextHeight;
                        canvas.width = width;
                        canvas.height = height;
                        gl.viewport(0, 0, width, height);
                        gl.uniform1f(uniforms.ratio, width / height);
                    };

                    const draw = (time) => {
                        frameId = 0;
                        if (!isVisible || document.hidden) return;
                        const rect = canvas.getBoundingClientRect();
                        if (rect.width === 0 || rect.height === 0) return;
                        gl.uniform1f(uniforms.time, time);
                        gl.uniform2f(uniforms.pointer, pointer.x, 1 - pointer.y);
                        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
                        frameId = window.requestAnimationFrame(draw);
                    };

                    const start = () => {
                        if (!frameId && isVisible && !document.hidden) {
                            resize();
                            frameId = window.requestAnimationFrame(draw);
                        }
                    };

                    const stop = () => {
                        if (frameId) window.cancelAnimationFrame(frameId);
                        frameId = 0;
                    };

                    const updatePointer = (event) => {
                        const rect = canvas.getBoundingClientRect();
                        if (!rect.width || !rect.height) return;
                        pointer.x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
                        pointer.y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
                    };

                    const resizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(() => {
                        resize();
                        start();
                    }) : null;

                    if (resizeObserver) resizeObserver.observe(canvas.parentElement || canvas);
                    window.addEventListener("resize", resize, { passive: true });
                    window.addEventListener("pointermove", updatePointer, { passive: true });
                    document.addEventListener("visibilitychange", () => {
                        isVisible = !document.hidden;
                        if (isVisible) start();
                        else stop();
                    });
                    resize();
                    start();
                }
            }
        }

        const cookieKey = "tagback-cookies-accepted";
        const cookieBanner = $("#cookie-banner");

        if (cookieBanner) {
            let cookieChoice = null;
            try {
                cookieChoice = localStorage.getItem(cookieKey);
            } catch (_) {}

            const acceptButton = $("[data-cookie-accept]", cookieBanner);
            const rejectButton = $("[data-cookie-reject]", cookieBanner);
            let bannerTimer = 0;

            const closeCookieBanner = (choice) => {
                try {
                    localStorage.setItem(cookieKey, choice);
                } catch (_) {}
                cookieBanner.classList.remove("is-visible");
                cookieBanner.setAttribute("aria-hidden", "true");
                window.clearTimeout(bannerTimer);
                window.setTimeout(() => cookieBanner.remove(), 450);
            };

            if (cookieChoice === "0" || cookieChoice === "1") {
                cookieBanner.remove();
            } else {
                cookieBanner.setAttribute("aria-hidden", "true");
                bannerTimer = window.setTimeout(() => {
                    if (!cookieBanner.isConnected) return;
                    cookieBanner.classList.add("is-visible");
                    cookieBanner.setAttribute("aria-hidden", "false");
                }, 1200);
            }

            if (acceptButton) acceptButton.addEventListener("click", () => closeCookieBanner("1"));
            if (rejectButton) rejectButton.addEventListener("click", () => closeCookieBanner("0"));
        }

        const menuToggle = $(".menu-toggle");
        const mainNav = $(".main-nav");
        const header = $(".site-header");

        if (menuToggle && mainNav) {
            const closeMenu = () => {
                mainNav.classList.remove("is-open");
                if (header) header.classList.remove("menu-open");
                document.body.classList.remove("menu-open");
                menuToggle.classList.remove("active");
                menuToggle.setAttribute("aria-expanded", "false");
                menuToggle.setAttribute("aria-label", "Abrir menú");
            };

            const openMenu = () => {
                mainNav.classList.add("is-open");
                if (header) header.classList.add("menu-open");
                document.body.classList.add("menu-open");
                menuToggle.classList.add("active");
                menuToggle.setAttribute("aria-expanded", "true");
                menuToggle.setAttribute("aria-label", "Cerrar menú");
            };

            menuToggle.addEventListener("click", () => {
                if (mainNav.classList.contains("is-open")) closeMenu();
                else openMenu();
            });

            $$('a[href]', mainNav).forEach((link) => link.addEventListener("click", closeMenu));

            document.addEventListener("keydown", (event) => {
                if (event.key === "Escape" && mainNav.classList.contains("is-open")) {
                    closeMenu();
                    menuToggle.focus();
                }
            });

            mobileMenuQuery.addEventListener("change", (event) => {
                if (!event.matches) closeMenu();
            });

            document.addEventListener("click", (event) => {
                if (!mainNav.classList.contains("is-open")) return;
                if (header && !header.contains(event.target)) closeMenu();
            });
        }

        if (header) {
            let scrollFrame = 0;
            const updateHeader = () => {
                header.classList.toggle("scrolled", window.scrollY > 20);
                scrollFrame = 0;
            };
            window.addEventListener("scroll", () => {
                if (scrollFrame) return;
                scrollFrame = window.requestAnimationFrame(updateHeader);
            }, { passive: true });
            updateHeader();
        }

        $$(".service-card").forEach((card) => {
            const trigger = $(".service-card-header", card);
            if (!trigger) return;
            trigger.addEventListener("click", () => {
                const shouldOpen = !card.classList.contains("is-open");
                const group = card.parentElement;
                if (group) {
                    $$(".service-card", group).forEach((other) => {
                        other.classList.remove("is-open");
                        const otherTrigger = $(".service-card-header", other);
                        if (otherTrigger) otherTrigger.setAttribute("aria-expanded", "false");
                    });
                }
                card.classList.toggle("is-open", shouldOpen);
                trigger.setAttribute("aria-expanded", String(shouldOpen));
            });
        });

        const exclusiveDetails = (selector) => {
            const items = $$(selector);
            items.forEach((item) => {
                item.addEventListener("toggle", () => {
                    if (!item.open) return;
                    items.forEach((other) => {
                        if (other !== item && other.open) other.open = false;
                    });
                });
            });
        };

        exclusiveDetails(".faq-item");
        exclusiveDetails(".process-item");

        const projectRadios = $$('input[name="project_type"]');
        const planProjectTypes = {
            landing: "landing",
            "web-corporativa": "landing",
            ecommerce: "web-corporativa",
            personalizado: "otro"
        };

        const choosePlan = (plan) => {
            const projectType = planProjectTypes[plan] || plan;
            const radio = projectRadios.find((item) => item.value === projectType);
            if (!radio) return false;
            radio.checked = true;
            radio.dispatchEvent(new Event("change", { bubbles: true }));
            const fieldset = radio.closest("fieldset");
            if (fieldset) {
                fieldset.classList.add("is-prefilled");
                window.setTimeout(() => fieldset.classList.remove("is-prefilled"), 1400);
            }
            return true;
        };

        $$('[data-plan]').forEach((card) => {
            card.addEventListener("click", () => {
                const plan = card.getAttribute("data-plan");
                if (!plan) return;
                try {
                    sessionStorage.setItem("tagback-selected-plan", plan);
                } catch (_) {}
                choosePlan(plan);
            });
        });

        const applyPlanFromLocation = () => {
            let selectedPlan = "";
            try {
                selectedPlan = sessionStorage.getItem("tagback-selected-plan") || "";
            } catch (_) {}
            const params = new URLSearchParams(window.location.search);
            selectedPlan = params.get("plan") || selectedPlan;
            if (selectedPlan && choosePlan(selectedPlan)) {
                try {
                    sessionStorage.removeItem("tagback-selected-plan");
                } catch (_) {}
            }
        };

        applyPlanFromLocation();

        const quoteForm = $(".quote-form");

        if (quoteForm) {
            const submitArea = $(".quote-form-submit", quoteForm);
            const submitButton = $('button[type="submit"]', quoteForm);
            const defaultButtonText = submitButton ? submitButton.textContent.trim() : "Enviar consulta";

            const showFeedback = (type, message) => {
                if (!submitArea) return;
                let feedback = $(".form-feedback", quoteForm);
                if (!feedback) {
                    feedback = document.createElement("p");
                    feedback.className = "form-feedback";
                    submitArea.appendChild(feedback);
                }
                feedback.textContent = message;
                feedback.setAttribute("role", "status");
                feedback.setAttribute("aria-live", "polite");
                feedback.dataset.state = type;
            };

            const clearFeedback = () => {
                const feedback = $(".form-feedback", quoteForm);
                if (feedback) feedback.remove();
            };

            const getErrorMessage = (field) => {
                if (field.validity.valueMissing) return "Este campo es obligatorio.";
                if (field.validity.typeMismatch && field.type === "email") return "Ingresá un correo electrónico válido.";
                if (field.validity.patternMismatch) return "Revisá el formato ingresado.";
                if (!field.checkValidity()) return "Revisá este dato.";
                return "";
            };

            const setFieldError = (field, message) => {
                const wrapper = field.closest(".form-field") || field.closest("fieldset");
                if (!wrapper) return;
                let error = $(".form-field-error", wrapper);
                if (!error) {
                    error = document.createElement("span");
                    error.className = "form-field-error";
                    wrapper.appendChild(error);
                }
                if (message) {
                    field.setAttribute("aria-invalid", "true");
                    error.textContent = message;
                    error.classList.add("is-visible");
                } else {
                    field.removeAttribute("aria-invalid");
                    error.textContent = "";
                    error.classList.remove("is-visible");
                }
            };

            const validateRadioGroup = () => {
                if (!projectRadios.length) return true;
                const isSelected = projectRadios.some((radio) => radio.checked);
                projectRadios.forEach((radio) => setFieldError(radio, isSelected ? "" : "Seleccioná un tipo de proyecto."));
                return isSelected;
            };

            const validateField = (field) => {
                const message = getErrorMessage(field);
                setFieldError(field, message);
                return !message;
            };

            $$('input:not([type="radio"]), textarea, select', quoteForm).forEach((field) => {
                field.addEventListener("blur", () => validateField(field));
                field.addEventListener("input", () => {
                    if (field.getAttribute("aria-invalid") === "true") validateField(field);
                });
                field.addEventListener("change", () => {
                    if (field.getAttribute("aria-invalid") === "true") validateField(field);
                });
            });

            projectRadios.forEach((radio) => {
                radio.addEventListener("change", () => {
                    if (radio.checked) validateRadioGroup();
                });
                radio.addEventListener("blur", validateRadioGroup);
            });

            quoteForm.addEventListener("submit", async (event) => {
                event.preventDefault();
                clearFeedback();

                let isValid = validateRadioGroup();
                const fields = $$('input:not([type="radio"]), textarea, select', quoteForm);
                fields.forEach((field) => {
                    if (!validateField(field)) isValid = false;
                });

                if (!isValid) {
                    const firstInvalid = $('[aria-invalid="true"]', quoteForm);
                    if (firstInvalid) firstInvalid.focus();
                    return;
                }

                const action = quoteForm.getAttribute("action") || "";
                if (!action || action === "#" || action.includes("TU_ID")) {
                    showFeedback("info", "El formulario todavía no está configurado. Mientras tanto, escribinos a hola@tagback.com.");
                    return;
                }

                if (submitButton) {
                    submitButton.disabled = true;
                    submitButton.setAttribute("aria-busy", "true");
                    submitButton.textContent = "Enviando...";
                }

                try {
                    const response = await fetch(action, {
                        method: "POST",
                        body: new FormData(quoteForm),
                        headers: { Accept: "application/json" }
                    });
                    if (!response.ok) throw new Error("No se pudo enviar el formulario.");
                    quoteForm.reset();
                    $$('[aria-invalid="true"]', quoteForm).forEach((field) => field.removeAttribute("aria-invalid"));
                    $$(".form-field-error", quoteForm).forEach((error) => {
                        error.textContent = "";
                        error.classList.remove("is-visible");
                    });
                    showFeedback("success", "Tu consulta fue enviada correctamente.");
                } catch (_) {
                    showFeedback("error", "No pudimos enviar tu consulta. Intentá nuevamente o escribinos a hola@tagback.com.");
                } finally {
                    if (submitButton) {
                        submitButton.disabled = false;
                        submitButton.removeAttribute("aria-busy");
                        submitButton.textContent = defaultButtonText;
                    }
                }
            });
        }

        const yearElements = $$("[data-current-year]");
        const currentYear = new Date().getFullYear();
        yearElements.forEach((element) => {
            element.textContent = String(currentYear);
        });
    });
})();


/* TAGBACK — ribbons 3D proyectadas; el progreso depende del scroll. */
(() => {
  const canvas = document.getElementById('journey-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobileQuery = window.matchMedia('(max-width: 700px)');
  let w = 1, h = 1, dpr = 1, progress = 0, raf = 0;
  const ribbons = [
    { x: -.34, z: -110, width: 54, phase: .2, twist: 1.0, opacity: .48 },
    { x: .30, z: 40, width: 78, phase: 2.1, twist: 1.22, opacity: .68 },
    { x: .57, z: -210, width: 44, phase: 4.0, twist: .82, opacity: .34 }
  ];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, mobileQuery.matches ? 1.25 : 1.6);
    w = Math.max(1, window.innerWidth); h = Math.max(1, window.innerHeight);
    canvas.width = Math.round(w*dpr); canvas.height = Math.round(h*dpr);
    canvas.style.width = w+'px'; canvas.style.height = h+'px';
    ctx.setTransform(dpr,0,0,dpr,0,0);
    render();
  }

  function point(r, t, side) {
    const travel = progress * Math.PI * 2.35;
    const angle = t * Math.PI * 2.15 * r.twist + r.phase + travel;
    const y = (t - .5) * h * 1.62;
    const widthScale = (mobileQuery.matches ? .72 : 1);
    const half = r.width * widthScale * (.76 + .24*Math.cos(t*Math.PI*2));
    const bend = Math.sin(t*Math.PI*2.0 + r.phase + travel*.72) * w * .105;
    const centerX = r.x*w + bend + Math.sin(angle*.5)*w*.045;
    const x = centerX + Math.cos(angle)*half*side;
    const z = r.z + Math.sin(angle)*half*1.05 + Math.cos(t*Math.PI*2+travel)*90;
    return {x,y,z,light:Math.cos(angle)};
  }

  function project(p) {
    const focal = Math.max(w,h)*1.18;
    const depth = focal / (focal + p.z + 520);
    return { x: w*.5 + p.x*depth, y: h*.5 + p.y*depth, z:p.z, depth, light:p.light };
  }

  function renderRibbon(r) {
    const rows = mobileQuery.matches ? 34 : 52;
    const cols = 12;
    const cells = [];
    for (let i=0;i<rows;i++) {
      const t0=i/rows, t1=(i+1)/rows;
      for(let j=0;j<cols;j++) {
        const s0=-1+2*j/cols, s1=-1+2*(j+1)/cols;
        const a=project(point(r,t0,s0)), b=project(point(r,t0,s1));
        const c=project(point(r,t1,s1)), d=project(point(r,t1,s0));
        cells.push({p:[a,b,c,d], z:(a.z+b.z+c.z+d.z)/4, light:(a.light+b.light+c.light+d.light)/4});
      }
    }
    cells.sort((a,b)=>a.z-b.z);
    for(const cell of cells) {
      const p=cell.p;
      const shade=clamp(.5+cell.light*.34, .12, .9);
      const alpha=r.opacity*(.48+shade*.52);
      const tone=Math.round(142+shade*62);
      ctx.beginPath(); ctx.moveTo(p[0].x,p[0].y);
      for(let k=1;k<4;k++) ctx.lineTo(p[k].x,p[k].y);
      ctx.closePath();
      ctx.fillStyle=`rgba(${tone},${tone-5},${tone-14},${alpha*.33})`;
      ctx.fill();
      ctx.strokeStyle=`rgba(255,255,255,${alpha*.24})`;
      ctx.lineWidth=.65; ctx.stroke();
    }
    // Edge highlights make the folded membrane read as a solid, curved surface.
    for (const side of [-1,1]) {
      ctx.beginPath();
      for(let i=0;i<=rows;i++) {
        const p=project(point(r,i/rows,side));
        if(i===0) ctx.moveTo(p.x,p.y); else ctx.lineTo(p.x,p.y);
      }
      ctx.strokeStyle='rgba(255,255,255,.34)'; ctx.lineWidth=1.05; ctx.stroke();
    }
  }

  function render() {
    raf=0; ctx.clearRect(0,0,w,h);
    // Back-to-front layers create parallax and visible depth.
    ribbons.slice().sort((a,b)=>a.z-b.z).forEach(renderRibbon);
  }
  function schedule(){ if(!raf) raf=requestAnimationFrame(render); }
  function onScroll(){
    const max=Math.max(1,document.documentElement.scrollHeight-window.innerHeight);
    progress=clamp(window.scrollY/max,0,1);
    schedule();
  }
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',resize,{passive:true});
  mobileQuery.addEventListener?.('change',resize);
  resize(); onScroll();

  // Progressive reveals; original project markup and interaction remain intact.
  if ('IntersectionObserver' in window && !reduced) {
    const selector='.services-intro,.section-head,.service-card,.solution-card,.benefit-item,.work-card,.process-item,.plan-card,.faq-item,.contact-grid';
    const targets=document.querySelectorAll(selector);
    const observer=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        if(entry.isIntersecting){ entry.target.classList.add('is-in-view'); observer.unobserve(entry.target); }
      });
    },{threshold:.12,rootMargin:'0px 0px -4% 0px'});
    targets.forEach((el,index)=>{ el.classList.add('journey-reveal'); el.style.setProperty('--reveal-delay',`${(index%3)*75}ms`); observer.observe(el); });
  }
})();
