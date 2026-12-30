(() => {
  "use strict";

  const integrations = {
    caddy: { path: "/metrics" },
    traefik: { port: "8082" },
    fastapi: { port: "8000" },
    django: { port: "8000" },
    flask: { port: "8000" },
    express: { port: "3000" },
    fastify: { port: "3000" },
    hono: { port: "3000" },
    axum: { port: "3000" },
    actix: { port: "3000" },
    laravel: { port: "8000", requiresNamespace: true },
    symfony: { port: "8000", requiresNamespace: true },
    spring: { path: "/actuator" },
    micronaut: { path: "/prometheus" },
    quarkus: { path: "/q/metrics" },
    "statlite-metrics": { path: "/statlite/metrics" }
  };

  const elements = {
    builder: document.querySelector("#builder-flow"),
    inspect: document.querySelector("#inspect-flow"),
    name: document.querySelector("#app-name"),
    host: document.querySelector("#host"),
    port: document.querySelector("#port"),
    https: document.querySelector("#https"),
    output: document.querySelector("#yaml-output"),
    integrationGuides: document.querySelectorAll("[data-integration-guide]"),
    caddyUrl: document.querySelector("#caddy-url"),
    caddyHost: document.querySelector("#caddy-host"),
    copyConfig: document.querySelector("#copy-config"),
    validation: document.querySelector("#endpoint-validation"),
    metricsPath: document.querySelector("#metrics-path"),
    service: document.querySelector("#traefik-service"),
    namespace: document.querySelector("#prometheus-namespace"),
    nestAdapter: document.querySelector("#nest-adapter"),
    djangoMode: document.querySelector("#django-mode"),
    nativeInspect: document.querySelector("#native-inspect"),
    nativeCommand: document.querySelector("#native-inspect-command"),
    copyStatus: document.querySelector("#copy-status")
  };

  const selectedRadio = () => document.querySelector('input[name="integration"]:checked');
  const selectedIntegration = () => {
    const choice = selectedRadio().value;
    return choice === "nestjs" ? elements.nestAdapter.value : choice;
  };
  const namespaceByIntegration = new Map();

  const portDefault = (integration) => {
    if (integration === "django" && elements.djangoMode.value === "separate") return "8001";
    return integrations[integration]?.port || "8080";
  };

  const urlHost = (host) => {
    if (host.includes(":") && !host.startsWith("[")) return `[${host}]`;
    return host;
  };

  const validHttpUrl = (value) => {
    if (/[\s\\?#]/u.test(value) || /%(?![A-Fa-f0-9]{2})/.test(value)) return false;
    try {
      const url = new URL(value);
      return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
    } catch {
      return false;
    }
  };

  const shellQuote = (value) => `'${value.replaceAll("'", "'\"'\"'")}'`;

  const updateYaml = () => {
    const integration = selectedIntegration();
    if (integration === "inspect") return;
    const target = integrations[integration];
    const isCaddy = integration === "caddy";
    const isNative = Boolean(target.port);
    const host = elements.host.value.trim();
    const port = elements.port.value.trim();
    const path = isNative ? elements.metricsPath.value.trim() : target.path;
    const scheme = elements.https.checked ? "https" : "http";
    const url = isCaddy ? elements.caddyUrl.value.trim() : `${scheme}://${urlHost(host)}:${port}${path}`;
    const service = elements.service.value.trim();
    const namespace = elements.namespace.value.trim();
    const mode = elements.djangoMode.value;
    const caddyHost = elements.caddyHost.value.trim();
    const invalidHost = !isCaddy && (!host || /[\s\/\\@?#]/u.test(host));
    const invalidPort = !isCaddy && (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535);
    const invalidPath = isNative && (!path.startsWith("/") || /[\s\\?#]/u.test(path) || !validHttpUrl(`http://localhost${path}`));
    const invalidService = integration === "traefik" && (!/^[^@\p{Cc}]+@[a-zA-Z0-9_-]+$/u.test(service) || new TextEncoder().encode(service).length > 1024);
    const invalidNamespace = Boolean(target.requiresNamespace) && !/^[A-Za-z_][A-Za-z_0-9]*$/.test(namespace);
    const invalidUrl = !validHttpUrl(url);
    const validation = [
      [elements.caddyUrl, isCaddy && invalidUrl, "Enter a valid Caddy HTTP or HTTPS metrics URL."],
      [elements.caddyHost, isCaddy && !caddyHost, "Enter the exact Caddy host label."],
      [elements.host, invalidHost, "Enter a hostname or IP address."],
      [elements.port, invalidPort, "Enter a port from 1 to 65535."],
      [elements.metricsPath, invalidPath, "Enter a metrics path beginning with /, without a query or fragment."],
      [elements.service, invalidService, "Enter a Traefik service like alpha@file."],
      [elements.namespace, invalidNamespace, "Enter the exact exporter prefix using letters, digits, and underscores. Start with a letter or underscore."]
    ];
    let message = "";
    for (const [field, invalid, error] of validation) {
      field.setAttribute("aria-invalid", String(invalid));
      if (invalid && !message) message = error;
    }
    if (invalidUrl && !message) {
      message = "Enter a valid host and metrics endpoint.";
      elements.host.setAttribute("aria-invalid", "true");
    }
    elements.validation.textContent = message;
    elements.validation.hidden = !message;
    elements.copyConfig.disabled = Boolean(message);
    elements.output.closest(".yaml").classList.toggle("yaml-invalid", Boolean(message));
    elements.nativeInspect.hidden = !isNative || Boolean(message);
    if (message) {
      elements.output.textContent = `# ${message}`;
      return;
    }
    const targetOptions = [];
    if (isCaddy) targetOptions.push(`host: ${JSON.stringify(caddyHost)}`);
    if (integration === "traefik") targetOptions.push(`service: ${JSON.stringify(service)}`);
    if (integration === "django") targetOptions.push(`django_metrics_mode: ${mode}`);
    if (target.requiresNamespace) targetOptions.push(`prometheus_namespace: ${JSON.stringify(namespace)}`);
    if (isNative) {
      const command = ["statlite", "inspect", "--type", integration];
      if (integration === "traefik") command.push("--service", shellQuote(service));
      if (integration === "django") command.push("--django-metrics-mode", mode);
      if (target.requiresNamespace) command.push("--prometheus-namespace", shellQuote(namespace));
      command.push(shellQuote(url));
      elements.nativeCommand.textContent = command.join(" ");
    }
    elements.output.textContent = `server:
  listen: 127.0.0.1:9090

storage:
  sqlite_path: ./statlite.sqlite

polling:
  interval: 30s

targets:
  - name: ${JSON.stringify(elements.name.value.trim() || "my-app")}
    type: ${integration}
    url: ${JSON.stringify(url)}
${targetOptions.map((option) => `    ${option}\n`).join("")}`;
  };

  let previousPortDefault = "8080";
  const updatePort = (integration) => {
    const nextDefault = portDefault(integration);
    if (elements.port.value === previousPortDefault) elements.port.value = nextDefault;
    previousPortDefault = nextDefault;
  };

  const updateIntegration = () => {
    const integration = selectedIntegration();
    const isInspect = integration === "inspect";
    elements.builder.hidden = isInspect;
    elements.inspect.hidden = !isInspect;
    document.querySelectorAll("[data-app-endpoint]").forEach((field) => { field.hidden = integration === "caddy"; });
    document.querySelectorAll("[data-caddy-endpoint]").forEach((field) => { field.hidden = integration !== "caddy"; });
    document.querySelector("[data-native-endpoint]").hidden = !integrations[integration]?.port;
    document.querySelector("[data-traefik-service]").hidden = integration !== "traefik";
    document.querySelector("[data-django-mode]").hidden = integration !== "django";
    document.querySelector("[data-prometheus-namespace]").hidden = !integrations[integration]?.requiresNamespace;
    elements.namespace.value = namespaceByIntegration.get(integration) || "";
    const isNest = selectedRadio().value === "nestjs";
    elements.nestAdapter.closest("label").hidden = !isNest;
    let guideId = integration;
    if (isNest) guideId = `nestjs-${integration}`;
    if (selectedRadio().closest("#integrations-go")) guideId = "go";
    elements.integrationGuides.forEach((guide) => {
      guide.hidden = guide.dataset.integrationGuide !== guideId;
    });
    if (!isInspect && integration !== "caddy") updatePort(integration);
    updateYaml();
  };

  const labelTimers = new WeakMap();
  let statusTimer;
  const copyText = async (text, button) => {
    let copied = false;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch (_) {
      // Fall through to the legacy copy path.
    }

    if (!copied) {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.append(area);
      area.select();
      try {
        copied = document.execCommand("copy");
      } catch (_) {
        copied = false;
      }
      area.remove();
    }

    const label = button.querySelector(".copy-label");
    const copiedItem = button.dataset.defaultLabel.replace("Copy", "").trim();
    if (copied) {
      label.textContent = "Copied";
      elements.copyStatus.textContent = `${copiedItem[0].toUpperCase()}${copiedItem.slice(1)} copied to clipboard.`;
      elements.copyStatus.classList.remove("error");
    } else {
      label.textContent = "Copy failed";
      elements.copyStatus.textContent = "Could not copy automatically. Select the text and copy it manually.";
      elements.copyStatus.classList.add("error");
    }
    elements.copyStatus.classList.add("visible");
    clearTimeout(labelTimers.get(button));
    labelTimers.set(button, setTimeout(() => {
      label.textContent = button.dataset.defaultLabel;
    }, 1800));
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      elements.copyStatus.classList.remove("visible");
      elements.copyStatus.classList.remove("error");
    }, 1800);
  };

  const ecosystemButtons = [...document.querySelectorAll("[data-ecosystem]")];
  const syncEcosystem = () => {
    const activePanel = selectedRadio().closest(".integration-grid");
    ecosystemButtons.forEach((button) => {
      const panel = document.getElementById(button.getAttribute("aria-controls"));
      const active = panel === activePanel;
      button.setAttribute("aria-pressed", String(active));
      panel.hidden = !active;
    });
    updateIntegration();
  };

  const chooseEcosystem = (button, choice) => {
    const current = selectedRadio();
    current.closest(".integration-grid").dataset.choice = current.value;
    const panel = document.getElementById(button.getAttribute("aria-controls"));
    const inputs = [...panel.querySelectorAll("input")];
    const next = inputs.find((input) => input.value === (choice || panel.dataset.choice)) || inputs[0];
    next.checked = true;
    syncEcosystem();
    return next;
  };

  ecosystemButtons.forEach((button) => {
    button.addEventListener("click", () => chooseEcosystem(button));
  });
  const otherEcosystem = document.querySelector('[data-ecosystem="other"]');
  document.querySelector("#choose-inspect").addEventListener("click", () => {
    chooseEcosystem(otherEcosystem, "inspect").focus();
  });
  document.querySelectorAll(".recipe-select").forEach((button) => {
    button.addEventListener("click", () => {
      chooseEcosystem(otherEcosystem, "statlite-metrics").focus();
    });
  });
  document.querySelectorAll('input[name="integration"]').forEach((input) => {
    input.addEventListener("change", syncEcosystem);
  });
  [elements.name, elements.host, elements.port, elements.caddyUrl, elements.caddyHost, elements.metricsPath, elements.service].forEach((input) => input.addEventListener("input", updateYaml));
  elements.namespace.addEventListener("input", () => {
    namespaceByIntegration.set(selectedIntegration(), elements.namespace.value);
    updateYaml();
  });
  elements.nestAdapter.addEventListener("change", updateIntegration);
  elements.djangoMode.addEventListener("change", () => {
    updatePort("django");
    updateYaml();
  });
  elements.https.addEventListener("change", updateYaml);
  elements.copyConfig.addEventListener("click", (event) => copyText(elements.output.textContent, event.currentTarget));
  document.querySelector("#copy-command").addEventListener("click", (event) => copyText(document.querySelector("#inspect-command").textContent, event.currentTarget));

  syncEcosystem();
  window.addEventListener("pageshow", syncEcosystem);
})();
