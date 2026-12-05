import { describe, expect, it } from "vitest";
import { dedupeObservations, mentionsPain } from "./observations";

describe("mentionsPain", () => {
    it.each([
        "Dor leve no ombro esquerdo (de novo?).",
        "Doeu o joelho na descida",
        "ombro dói um pouco",
        "Incômodo no punho",
        "senti uma fisgada na lombar",
        "choque no cotovelo",
        "não cansou, mas doeu o ombro",
    ])("acha dor em %s", (text) => {
        expect(mentionsPain(text)).toBe(true);
    });

    it.each([
        "Halteres de 22kg.",
        "Esse desenvolvimento não dói, mas cansa pra caceta.",
        "Sem dor hoje",
        "Doidera de academia cheia",
        "Academia cheia, descansei menos",
    ])("não acha dor em %s", (text) => {
        expect(mentionsPain(text)).toBe(false);
    });
});

describe("dedupeObservations", () => {
    it("tira repetidos e vazios", () => {
        expect(dedupeObservations(["Halteres de 22kg.", null, "Halteres de 22kg.", "  "])).toEqual(["Halteres de 22kg."]);
    });

    it("fica com a versão aumentada da mesma nota", () => {
        expect(
            dedupeObservations(["Descansei menos.", "Descansei menos. Ele me olhou feio.", "Outra coisa"]),
        ).toEqual(["Descansei menos. Ele me olhou feio.", "Outra coisa"]);
    });

    it("ignora a versão menor que vem depois", () => {
        expect(dedupeObservations(["Nota longa aqui", "Nota longa"])).toEqual(["Nota longa aqui"]);
    });
});
