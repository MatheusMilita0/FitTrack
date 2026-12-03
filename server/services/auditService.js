import { query } from "../db.js";

// Registra uma operação na trilha de auditoria.
export async function logAudit({
  usuarioId = null,
  operacao,
  detalhes = {},
  ip = null,
}) {
  await query(
    `INSERT INTO auditoria_operacoes (usuario_id, operacao, detalhes, ip)
       VALUES ($1, $2, $3, $4)`,
    [usuarioId, operacao, JSON.stringify(detalhes), ip]
  );
}

export default {
  logAudit,
};
