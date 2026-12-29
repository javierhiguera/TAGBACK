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

        /* =====================================================
           ESCENA 3D CONTINUA — OBJETO PROPIO POR SECCIÓN
           ===================================================== */
        const journeyCanvas = $("#journey-canvas");
        const THREE = window.THREE;

        if (journeyCanvas && THREE) {
            const renderer = new THREE.WebGLRenderer({
                canvas: journeyCanvas,
                alpha: true,
                antialias: true,
                powerPreference: "low-power"
            });
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
            renderer.setSize(window.innerWidth, window.innerHeight, false);
            renderer.outputColorSpace = THREE.SRGBColorSpace;
            renderer.toneMapping = THREE.ACESFilmicToneMapping;
            renderer.toneMappingExposure = 1.05;

            const scene = new THREE.Scene();
            const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, .1, 100);
            camera.position.set(0, 0, 10);

            scene.add(new THREE.AmbientLight(0xffffff, 1.45));
            const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
            keyLight.position.set(-3, 5, 8);
            scene.add(keyLight);
            const coolLight = new THREE.PointLight(0x9bafbe, 32, 18);
            coolLight.position.set(4, 2, 5);
            scene.add(coolLight);
            const deepLight = new THREE.PointLight(0x263b50, 24, 16);
            deepLight.position.set(-4, -3, 3);
            scene.add(deepLight);

            const palette = {
                deep: 0x263b50,
                steel: 0x607c91,
                mist: 0x9bafbe,
                pale: 0xd6dee3,
                warm: 0xf7f5f0
            };
            const materials = {
                deep: new THREE.MeshPhysicalMaterial({ color: palette.deep, metalness: .32, roughness: .28, clearcoat: .65, transparent: true, opacity: 1 }),
                steel: new THREE.MeshPhysicalMaterial({ color: palette.steel, metalness: .38, roughness: .24, clearcoat: .8, transparent: true, opacity: 1 }),
                mist: new THREE.MeshPhysicalMaterial({ color: palette.mist, metalness: .18, roughness: .2, transmission: .12, transparent: true, opacity: 1 }),
                pale: new THREE.MeshPhysicalMaterial({ color: palette.pale, metalness: .12, roughness: .3, transparent: true, opacity: 1 }),
                warm: new THREE.MeshPhysicalMaterial({ color: palette.warm, metalness: .08, roughness: .22, transparent: true, opacity: 1 })
            };
            const edgeMaterial = new THREE.LineBasicMaterial({ color: palette.mist, transparent: true, opacity: .65 });
            const stageNames = [".hero", "#servicios", "#soluciones", "#beneficios", "#trabajos", "#proceso", "#planes", "#faq", "#contacto"];
            const stageSections = stageNames.map((selector) => $(selector)).filter(Boolean);
            const stages = [];

            const addMesh = (group, geometry, material, position = [0, 0, 0], rotation = [0, 0, 0]) => {
                const mesh = new THREE.Mesh(geometry, material.clone());
                mesh.position.set(...position);
                mesh.rotation.set(...rotation);
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                group.add(mesh);
                return mesh;
            };

            const addEdge = (group, a, b, radius = .018, material = edgeMaterial) => {
                const start = new THREE.Vector3(...a);
                const end = new THREE.Vector3(...b);
                const direction = new THREE.Vector3().subVectors(end, start);
                const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 8), material.clone());
                mesh.position.copy(start).add(end).multiplyScalar(.5);
                mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
                group.add(mesh);
                return mesh;
            };

            const makeStage = (builder) => {
                const group = new THREE.Group();
                builder(group);
                group.traverse((object) => {
                    if (!object.isMesh && !object.isLine) return;
                    object.userData.baseOpacity = object.material.opacity;
                    object.userData.baseScale = object.scale.clone();
                });
                scene.add(group);
                stages.push(group);
            };

            /* Hero: una idea toma forma. */
            makeStage((g) => {
                addMesh(g, new THREE.IcosahedronGeometry(.88, 3), materials.steel);
                addMesh(g, new THREE.TorusGeometry(1.22, .025, 12, 100), materials.mist, [0, 0, 0], [.75, .3, .2]);
                addMesh(g, new THREE.TorusGeometry(1.48, .012, 8, 100), materials.pale, [0, 0, 0], [.2, .8, -.35]);
                [[1.65,.35,.15],[-1.35,.85,-.3],[.2,-1.55,.2]].forEach((p, i) => addMesh(g, new THREE.SphereGeometry(.09 + i * .025, 20, 16), materials.warm, p));
            });

            /* Servicios: módulos funcionales diferenciados. */
            makeStage((g) => {
                const dims = [[.72,.72,.72], [.72,.48,.72], [.72,.9,.72]];
                dims.forEach((d, i) => {
                    addMesh(g, new THREE.BoxGeometry(...d), [materials.steel, materials.mist, materials.deep][i], [(i - 1) * 1.05, (i % 2 ? .2 : -.12), 0], [.15, i * .22, .08]);
                    addMesh(g, new THREE.EdgesGeometry(new THREE.BoxGeometry(...d)), new THREE.LineBasicMaterial({ color: palette.warm, transparent: true, opacity: .55 }), [(i - 1) * 1.05, (i % 2 ? .2 : -.12), 0]);
                });
            });

            /* Soluciones: nodos que se conectan. */
            makeStage((g) => {
                const pts = [[0,0,0],[-1.35,.75,0],[1.35,.75,0],[-1.1,-.9,.15],[1.15,-.95,-.1],[0,1.55,-.25]];
                pts.slice(1).forEach((p) => addEdge(g, pts[0], p, .022));
                pts.forEach((p, i) => addMesh(g, new THREE.SphereGeometry(i === 0 ? .38 : .22, 32, 24), i === 0 ? materials.deep : (i % 2 ? materials.mist : materials.steel), p));
            });

            /* Beneficios: un núcleo protegido y estable. */
            makeStage((g) => {
                addMesh(g, new THREE.DodecahedronGeometry(.9, 0), materials.steel, [0,0,0], [.25,.4,.1]);
                addMesh(g, new THREE.TorusGeometry(1.25, .035, 12, 96), materials.warm, [0,0,0], [Math.PI/2,.2,.3]);
                addMesh(g, new THREE.TorusGeometry(1.5, .018, 8, 96), materials.mist, [0,0,0], [.7,.3,.8]);
            });

            /* Proyectos: dos volúmenes tipo marco, sin tocar sus imágenes. */
            makeStage((g) => {
                [-.82,.82].forEach((x, i) => {
                    const frame = new THREE.BoxGeometry(1.18, 1.55, .12);
                    addMesh(g, frame, i ? materials.deep : materials.steel, [x,0,0], [0, i ? -.12 : .12, 0]);
                    addMesh(g, new THREE.BoxGeometry(.92,1.28,.035), i ? materials.mist : materials.pale, [x,0,.09], [0, i ? -.12 : .12, 0]);
                    addMesh(g, new THREE.BoxGeometry(.65,.055,.04), materials.warm, [x,-.48,.14]);
                    addMesh(g, new THREE.BoxGeometry(.48,.045,.04), materials.steel, [x,-.62,.14]);
                });
            });

            /* Proceso: cinco pasos conectados y ensamblados. */
            makeStage((g) => {
                const pts = [[-1.65,0,0],[-.82,.42,0],[0,0,0],[.82,.42,0],[1.65,0,0]];
                for (let i = 0; i < pts.length - 1; i++) addEdge(g, pts[i], pts[i + 1], .025);
                pts.forEach((p, i) => {
                    addMesh(g, new THREE.BoxGeometry(.48,.48,.48), [materials.deep,materials.steel,materials.mist,materials.pale,materials.warm][i], p, [.2 * i,.25 * i,.08]);
                });
            });

            /* Planes: bloques de distinto alcance. */
            makeStage((g) => {
                const heights = [.65,1.05,1.45,1.85];
                heights.forEach((h, i) => {
                    addMesh(g, new THREE.BoxGeometry(.62,h,.62), [materials.deep,materials.steel,materials.mist,materials.pale][i], [(i - 1.5) * .78,(h - 1) * .2,0], [0,.12 * i,0]);
                });
            });

            /* FAQ: intercambio de información. */
            makeStage((g) => {
                addMesh(g, new THREE.BoxGeometry(1.5,.82,.22), materials.steel, [-.58,.35,0], [0,0,.08]);
                addMesh(g, new THREE.ConeGeometry(.2,.32,4), materials.steel, [-1.05,-.22,.02], [0,0,.65]);
                addMesh(g, new THREE.BoxGeometry(1.35,.72,.2), materials.deep, [.72,-.42,-.15], [0,0,-.08]);
                addMesh(g, new THREE.ConeGeometry(.18,.3,4), materials.deep, [1.18,-.88,-.12], [0,0,-.65]);
                [-.9,-.58,-.26].forEach((x) => addMesh(g, new THREE.SphereGeometry(.055,16,12), materials.warm, [x,.35,.15]));
                [.38,.68,.98].forEach((x) => addMesh(g, new THREE.SphereGeometry(.05,16,12), materials.mist, [x,-.42,0]));
            });

            /* Contacto: dos extremos que se encuentran en un punto común. */
            makeStage((g) => {
                addMesh(g, new THREE.TorusGeometry(1.12,.075,16,96), materials.steel, [0,0,0], [.55,.2,.15]);
                addMesh(g, new THREE.SphereGeometry(.34,32,24), materials.warm, [0,0,.12]);
                const pts = [[-1.65,.65,0],[1.65,.65,0],[-1.65,-.65,0],[1.65,-.65,0]];
                pts.forEach((p, i) => {
                    addEdge(g, p, [0,0,0], .022);
                    addMesh(g, new THREE.SphereGeometry(.16,24,18), i % 2 ? materials.mist : materials.deep, p);
                });
            });

            /* Eje de conexión: nodos discretos entre las etapas, no cintas. */
            const spinePoints = [];
            for (let i = 0; i < 9; i++) spinePoints.push(new THREE.Vector3(-2.1 + i * .52, Math.sin(i * .72) * .34, -1.1));
            const spineGroup = new THREE.Group();
            const spine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(spinePoints), new THREE.LineBasicMaterial({ color: palette.mist, transparent: true, opacity: .22 }));
            spineGroup.add(spine);
            spinePoints.forEach((point) => addMesh(spineGroup, new THREE.SphereGeometry(.035,12,10), materials.mist, point.toArray()));
            scene.add(spineGroup);

            const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
            const getJourneyProgress = () => {
                const marker = window.scrollY + window.innerHeight * .52;
                if (stageSections.length < 2) return 0;
                for (let i = 0; i < stageSections.length - 1; i++) {
                    const currentTop = stageSections[i].getBoundingClientRect().top + window.scrollY;
                    const nextTop = stageSections[i + 1].getBoundingClientRect().top + window.scrollY;
                    if (marker >= currentTop && marker < nextTop) return i + clamp((marker - currentTop) / Math.max(1, nextTop - currentTop), 0, 1);
                }
                return marker < stageSections[0].offsetTop ? 0 : stageSections.length - 1;
            };

            let frameId = 0;
            let lastTime = 0;
            let visible = !document.hidden;
            let journeyProgress = getJourneyProgress();
            const resizeJourney = () => {
                const width = window.innerWidth;
                const height = window.innerHeight;
                renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 780 ? 1.15 : 1.6));
                renderer.setSize(width, height, false);
                camera.aspect = width / height;
                camera.position.x = width < 780 ? 0 : .25;
                camera.position.y = width < 780 ? .15 : 0;
                camera.fov = width < 780 ? 43 : 34;
                camera.updateProjectionMatrix();
                stages.forEach((group) => {
                    group.position.x = width < 780 ? 0 : 1.75;
                    group.position.y = width < 780 ? -1.45 : 0;
                    group.scale.setScalar(width < 780 ? .64 : 1);
                });
                spineGroup.position.x = width < 780 ? 0 : 1.75;
                spineGroup.position.y = width < 780 ? -1.45 : 0;
            };

            const renderJourney = (time) => {
                frameId = 0;
                if (!visible || document.hidden) return;
                const seconds = time * .001;
                const targetProgress = getJourneyProgress();
                journeyProgress += (targetProgress - journeyProgress) * .055;
                stages.forEach((group, index) => {
                    const distance = Math.abs(journeyProgress - index);
                    const strength = clamp(1 - distance, 0, 1);
                    const fade = .035 + strength * .92;
                    group.visible = distance < 1.45;
                    group.traverse((object) => {
                        if (!object.isMesh && !object.isLine) return;
                        const base = object.userData.baseOpacity ?? 1;
                        object.material.opacity = base * fade;
                    });
                    const targetScale = .78 + strength * .22;
                    group.scale.setScalar((window.innerWidth < 780 ? .64 : 1) * targetScale);
                    group.rotation.y = Math.sin(seconds * .32 + index * .7) * .16 + (journeyProgress - index) * .22;
                    group.rotation.x = Math.cos(seconds * .24 + index) * .07;
                    group.position.z = Math.sin(seconds * .5 + index) * .12;
                });
                spineGroup.rotation.z = Math.sin(seconds * .18) * .025;
                coolLight.position.x = 3.6 + Math.sin(seconds * .35) * .55;
                renderer.render(scene, camera);
                if (!reducedMotion) frameId = window.requestAnimationFrame(renderJourney);
            };

            const startJourney = () => {
                if (!frameId && visible && !document.hidden) frameId = window.requestAnimationFrame(renderJourney);
            };
            const stopJourney = () => {
                if (frameId) window.cancelAnimationFrame(frameId);
                frameId = 0;
            };
            window.addEventListener("resize", resizeJourney, { passive: true });
            window.addEventListener("scroll", () => {
                journeyProgress = getJourneyProgress();
                if (reducedMotion) startJourney();
            }, { passive: true });
            document.addEventListener("visibilitychange", () => {
                visible = !document.hidden;
                if (visible) startJourney();
                else stopJourney();
            });
            resizeJourney();
            if (reducedMotion) {
                stages.forEach((group, index) => { group.visible = index === 0; });
                renderer.render(scene, camera);
            } else {
                startJourney();
            }
        }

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
