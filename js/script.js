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


/* TAGBACK — cintas 3D reales mediante WebGL. Escena decorativa, independiente del sitio. */
(() => {
  'use strict';
  const canvas = document.getElementById('journey-canvas');
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
  if (!gl) { canvas.hidden = true; return; }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = matchMedia('(max-width: 700px)');
  const vertex = `
    attribute vec3 a_position;
    attribute vec3 a_color;
    varying vec3 v_color;
    void main(){ gl_Position=vec4(a_position,1.0); v_color=a_color; }
  `;
  const fragment = `
    precision mediump float;
    varying vec3 v_color;
    void main(){ gl_FragColor=vec4(v_color,0.88); }
  `;
  function shader(type, source){ const s=gl.createShader(type); gl.shaderSource(s,source); gl.compileShader(s); if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){ gl.deleteShader(s); return null; } return s; }
  const vs=shader(gl.VERTEX_SHADER,vertex), fs=shader(gl.FRAGMENT_SHADER,fragment);
  if(!vs||!fs){ canvas.hidden=true; return; }
  const program=gl.createProgram(); gl.attachShader(program,vs); gl.attachShader(program,fs); gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){ canvas.hidden=true; return; }
  gl.useProgram(program);
  const pLoc=gl.getAttribLocation(program,'a_position'), cLoc=gl.getAttribLocation(program,'a_color');
  const pBuffer=gl.createBuffer(), cBuffer=gl.createBuffer();
  const ribbons=[
    { phase:0.35, amp:1.12, width:0.43, twist:1.05, depth:0.0, tone:0.77 },
    { phase:2.55, amp:1.48, width:0.31, twist:1.32, depth:-0.8, tone:0.58 },
    { phase:4.35, amp:0.82, width:0.52, twist:0.88, depth:0.65, tone:0.68 }
  ];
  let width=1,height=1,dpr=1,scroll=window.scrollY||0,docHeight=1,raf=0,last=0,visible=true;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function resize(){
    width=innerWidth;height=innerHeight;dpr=Math.min(devicePixelRatio||1,mobile.matches?1.15:1.6);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    canvas.style.width=width+'px';canvas.style.height=height+'px';gl.viewport(0,0,canvas.width,canvas.height);
    docHeight=Math.max(document.documentElement.scrollHeight,height); schedule();
  }
  function project(x,y,z){
    const camera=7.2, focal=2.55, scale=focal/(camera-z);
    return [x*scale/(width/height), y*scale, clamp((z+2.0)/5.0,0,1)];
  }
  function makeRibbon(r, now, positions, colors){
    const count=mobile.matches?74:112, across=12;
    const start=scroll/Math.max(1,docHeight);
    const drift=reduced?0:now*0.000025;
    const total=docHeight/height;
    const tBase=start*total;
    const rows=[];
    for(let i=0;i<=count;i++){
      const local=i/count, pageT=tBase+(local-.5)*Math.min(1.65,Math.max(1.05,total>1?1.65:1.05));
      const phase=pageT*Math.PI*2.15+r.phase+drift;
      const y=((pageT*docHeight-scroll-height*.5)/height)*5.2;
      const x=Math.sin(phase*.72)*r.amp + Math.sin(phase*.31+r.phase)*.34;
      const z=Math.cos(phase*1.08)*1.28+r.depth;
      const tangent=Math.cos(phase*.72)*.72;
      const twist=phase*r.twist+Math.sin(phase*.48)*.52;
      const row=[];
      for(let j=0;j<=across;j++){
        const s=j/across*2-1, half=r.width*(.84+.16*Math.sin(phase*1.7));
        const wx=Math.cos(twist)*half*s;
        const wz=Math.sin(twist)*half*s;
        const px=x+wx, py=y+Math.sin(twist*1.25)*s*.13, pz=z+wz;
        const clip=project(px,py,pz); row.push(clip);
      }
      rows.push({row,phase,z});
    }
    for(let i=0;i<count;i++){
      const a=rows[i],b=rows[i+1];
      for(let j=0;j<across;j++){
        const v=[a.row[j],a.row[j+1],b.row[j+1],a.row[j],b.row[j+1],b.row[j]];
        for(let k=0;k<6;k++){
          const q=v[k], edge=(j/across), sideLight=.5+.5*Math.cos((edge-.5)*Math.PI*2);
          const wave=.5+.5*Math.sin(a.phase*1.4+edge*5.4);
          const light=clamp(.34+sideLight*.34+wave*.15+(q[2]*.12),.22,.9);
          const base=r.tone*light;
          positions.push(q[0],q[1],q[2]*.72-.35);
          colors.push(base*.99,base*.96,base*.90);
        }
      }
    }
  }
  function render(time){
    raf=0;if(!visible||document.hidden)return;
    const positions=[],colors=[];
    ribbons.forEach(r=>makeRibbon(r,time,positions,colors));
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER,pBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(positions),gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(pLoc);gl.vertexAttribPointer(pLoc,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,cBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(colors),gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(cLoc);gl.vertexAttribPointer(cLoc,3,gl.FLOAT,false,0,0);
    gl.drawArrays(gl.TRIANGLES,0,positions.length/3);
  }
  function schedule(){if(!raf)raf=requestAnimationFrame(render);}
  function onScroll(){scroll=window.scrollY||0;docHeight=Math.max(document.documentElement.scrollHeight,height);schedule();}
  window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('resize',resize,{passive:true});
  mobile.addEventListener?.('change',resize);
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(visible)schedule();});
  if(!reduced){const animate=()=>{schedule();setTimeout(animate,50);};animate();}
  resize();onScroll();
})();
