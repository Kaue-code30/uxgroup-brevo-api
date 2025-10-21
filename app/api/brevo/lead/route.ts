import { NextRequest, NextResponse } from "next/server";

const BREVO_API_KEY = process.env.BREVO_API_KEY!;
const BREVO_LIST_ID = process.env.BREVO_LIST_ID ? Number(process.env.BREVO_LIST_ID) : undefined;

// CORS: ajuste o domínio do seu site para produção
const ALLOWED_ORIGINS = [
  "https://uxgroup.com.br",
  "http://localhost:3000"
];

function corsResponse(body: any, status = 200, origin = "*") {
  return new NextResponse(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "POST,OPTIONS",
      "access-control-allow-headers": "content-type",
    },
  });
}

export async function OPTIONS(req: NextRequest) {
  const origin = req.headers.get("origin") || "*";
  const allow = ALLOWED_ORIGINS.includes(origin) ? origin : "*";
  return corsResponse({}, 200, allow);
}

function compact<T extends Record<string, any>>(obj: T): T {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    if (typeof v === "string" && v.trim() === "") continue;
    out[k] = v;
  }
  return out as T;
}

function normalizePhone(phone?: string) {
  if (!phone) return undefined;
  const raw = phone.trim();
  if (raw.startsWith("+")) return raw; // já em E.164
  const digits = raw.replace(/\D/g, "");
  if (!digits) return undefined;
  const normalized = digits.replace(/^0+/, "").replace(/^55/, "");
  return `+55${normalized}`;
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin") || "*";
  const allow = ALLOWED_ORIGINS.includes(origin) ? origin : "*";

  try {
    const body = await req.json();

    const {
      floating_first_name,
      floating_email,
      floating_phone,
      floating_company,
      floating_cargo,
      floating_segmento,
      floating_numeroFuncionarios,
      floating_querofalarSobre,
      floating_message,
      floating_terms,
      conversion_identifier,
      page_name,
    } = body ?? {};

    if (!floating_email) {
      return corsResponse({ error: "E-mail é obrigatório" }, 400, allow);
    }

    // Atributos conforme você criou (todos Texto)
    const attributes = compact({
      NOME: floating_first_name,
      EMPRESA: floating_company,
      CARGO: floating_cargo,
      JOB_TITLE: floating_cargo, // opcional
      INTERESTS: floating_querofalarSobre,
      PAGE_NAME: page_name,
      CONVERSION_IDENTIFIER: conversion_identifier,

      // manter FLOATING_* se quiser ver “o bruto” no Brevo
      FLOATING_FIRST_NAME: floating_first_name,
      FLOATING_COMPANY: floating_company,
      FLOATING_CARGO: floating_cargo,
      FLOATING_SEGMENTO: floating_segmento,
      FLOATING_NUMEROFUNCIONARIOS: floating_numeroFuncionarios,
      FLOATING_QUEROFALARSOBRE: floating_querofalarSobre,
      FLOATING_MESSAGE: floating_message,
      FLOATING_TERMS: floating_terms,
      FLOATING_PHONE: floating_phone,
    });

    const payload: Record<string, any> = compact({
      email: String(floating_email).trim(),
      sms: normalizePhone(floating_phone),
      attributes,
      updateEnabled: true,
      listIds: BREVO_LIST_ID ? [BREVO_LIST_ID] : undefined,
    });

    const res = await fetch("https://api.brevo.com/v3/contacts", {
      method: "POST",
      headers: {
        "api-key": BREVO_API_KEY,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    const text = await res.text();
    let json: any = {};
    try { json = JSON.parse(text); } catch {}

    if (!res.ok) {
      return corsResponse({ error: "Erro ao enviar lead ao Brevo", brevoResp: json || text, debugSent: payload }, 502, allow);
    }

    return corsResponse({ ok: true, brevoResp: json }, 200, allow);
  } catch (e: any) {
    return corsResponse({ error: e?.message ?? "Erro inesperado" }, 500, allow);
  }
}
