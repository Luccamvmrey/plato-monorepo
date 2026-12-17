/**
 * Atualização do app sem depender de a pessoa fechar e reabrir.
 *
 * Por que não basta o service worker: o Cloudflare guarda `/sw.js` por até 4 h, e o PWA
 * no iPhone volta do fundo sem recarregar, às vezes por dias. Então o app pergunta ao
 * servidor qual é a versão (`/version.json`, que ninguém guarda) e, se mudou, registra o
 * service worker com `?v=<versão nova>`: URL nova, o Cloudflare busca o arquivo novo. O
 * service worker assume na hora (skipWaiting + clientsClaim), e daí falta só recarregar,
 * o que `onReady` decide quando fazer.
 */

const CHECK_EVERY_MS = 30 * 60_000;

type Options = {
    /** O service worker novo já controla a página: recarregar mostra a versão nova. */
    onReady: () => void;
};

const fetchRemoteVersion = async (): Promise<string | null> => {
    try {
        const res = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
        if (!res.ok) return null;
        const { version } = (await res.json()) as { version?: string };
        return version ?? null;
    } catch {
        return null; // offline ou servidor fora: tenta na próxima.
    }
};

export const startAppUpdates = ({ onReady }: Options) => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return () => {};

    const sw = navigator.serviceWorker;
    // Sem controlador ao abrir = primeira instalação: a troca que vem a seguir não é update.
    let ignoreNextControllerChange = !sw.controller;
    let requestedVersion: string | null = null;
    let notified = false;

    const ready = () => {
        if (notified) return;
        notified = true;
        onReady();
    };

    const onControllerChange = () => {
        if (ignoreNextControllerChange) {
            ignoreNextControllerChange = false;
            return;
        }
        ready();
    };
    sw.addEventListener("controllerchange", onControllerChange);

    void sw.register(`/sw.js?v=${__APP_VERSION__}`, { scope: "/" }).catch(() => {});

    const check = async () => {
        if (notified || document.visibilityState !== "visible") return;
        const remote = await fetchRemoteVersion();
        if (!remote || remote === __APP_VERSION__ || remote === requestedVersion) return;
        requestedVersion = remote;
        try {
            await sw.register(`/sw.js?v=${remote}`, { scope: "/" });
        } catch {
            ready(); // sem service worker utilizável, recarregar já busca tudo na rede
            return;
        }
        if (!sw.controller) ready();
    };

    const onVisibility = () => {
        if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisibility);
    const interval = window.setInterval(() => void check(), CHECK_EVERY_MS);
    void check();

    return () => {
        sw.removeEventListener("controllerchange", onControllerChange);
        document.removeEventListener("visibilitychange", onVisibility);
        window.clearInterval(interval);
    };
};
