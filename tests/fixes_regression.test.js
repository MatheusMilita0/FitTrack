import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { setupTestEnvironment } from "./setup.js";
import { seedCatalog, loadDataset } from "../server/services/exerciseCatalog.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

describe("Regressões: validação CREF pelo admin, mídia de treinos e aba Pendentes", () => {
  let app, pool;

  beforeEach(() => {
    ({ app, pool } = setupTestEnvironment());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  async function registerUser(tipo, email, cpf, extra = {}) {
    const res = await request(app)
      .post("/api/auth/register")
      .send({
        data_nascimento: "2000-01-15",
        sexo_metabolico: "masculino",
        nome: tipo === "personal" ? "Personal Teste" : "Aluno Teste",
        tipo,
        email,
        cpf,
        senha: "SenhaForte123",
        cref: "357892-G/SP",
        area_formacao: "Educação Física",
        atuacao_principal: "Musculação",
        peso_kg: 72,
        altura_cm: 176,
        ...extra,
      });
    expect(res.status, res.body.error).toBe(201);
    return { id: res.body.user.id, cookie: res.headers["set-cookie"] };
  }

  async function createAdminCookie() {
    const res = await pool.query(
      `INSERT INTO usuarios (nome, cpf, email, senha_hash, tipo, status)
       VALUES ('Admin Teste', '99988877766', 'admin_fix@teste.com', 'hash', 'admin', 'Ativo')
       RETURNING id`
    );
    const adminId = res.rows[0].id;
    await pool.query(
      `INSERT INTO sessoes (token, usuario_id, expira_em)
       VALUES ('admin-fix-token', $1, CURRENT_TIMESTAMP + INTERVAL '1 day')`,
      [adminId]
    );
    return ["fittrack_session=admin-fix-token; Path=/; HttpOnly"];
  }

  it("permite homologação manual de CREF pelo admin autenticado quando serviço externo está em modo mock", async () => {
    vi.stubEnv("CREF_SERVICE_URL", "");
    vi.stubEnv("CREF_MODE", "mock");

    const adminCookie = await createAdminCookie();
    const personal = await registerUser("personal", "personal_manual@teste.com", "11144477735");

    // Sem homologacao_manual continua retornando 503 (RN05)
    const blocked = await request(app)
      .patch(`/api/admin/personais/${personal.id}/validar-cref`)
      .set("Cookie", adminCookie)
      .send({ status_cref: "Validado" });
    expect(blocked.status).toBe(503);

    // Com homologacao_manual: true pela conferência do admin, homologa e ativa a conta
    const approved = await request(app)
      .patch(`/api/admin/personais/${personal.id}/validar-cref`)
      .set("Cookie", adminCookie)
      .send({ status_cref: "Validado", homologacao_manual: true });
    expect(approved.status, approved.body.error).toBe(200);
    expect(approved.body.perfil.status_cref).toBe("Validado");

    const userRow = (
      await pool.query("SELECT status FROM usuarios WHERE id = $1", [personal.id])
    ).rows[0];
    expect(userRow.status).toBe("Ativo");

    const queueRow = (
      await pool.query("SELECT estado FROM validacoes_profissionais WHERE usuario_id = $1", [
        personal.id,
      ])
    ).rows[0];
    expect(queueRow.estado).toBe("concluido");

    // Personal recém-homologado consegue acessar rotas protegidas normalmente
    const alunosRes = await request(app)
      .get("/api/personal/alunos")
      .set("Cookie", personal.cookie);
    expect(alunosRes.status).toBe(200);
  });

  it("enriquece exercícios de treinos já salvos com fotos do catálogo quando EXERCISE_MEDIA_BASE_URL está configurada", async () => {
    vi.stubEnv(
      "EXERCISE_MEDIA_BASE_URL",
      "https://media.example.com/exercises/"
    );
    vi.stubEnv("CREF_SERVICE_URL", "");
    vi.stubEnv("CREF_MODE", "mock");

    const dataset = path.resolve(
      rootDir,
      "data",
      "exercises",
      "exercises-ptbr-full-translation.json"
    );
    const manifest = JSON.parse(
      fs.readFileSync(
        path.resolve(rootDir, "data", "exercises", "manifest.json"),
        "utf8"
      )
    );
    const { rows } = await loadDataset(dataset, manifest.sha256);
    const squat = rows.find(r => r.id === "Barbell_Squat");
    expect(squat).toBeDefined();
    await seedCatalog(pool, [squat], "test-media");

    const adminCookie = await createAdminCookie();
    const personal = await registerUser("personal", "personal_gif@teste.com", "11144477735");
    const aluno = await registerUser("student", "aluno_gif@teste.com", "52998224725");

    await request(app)
      .patch(`/api/admin/personais/${personal.id}/validar-cref`)
      .set("Cookie", adminCookie)
      .send({ status_cref: "Validado", homologacao_manual: true });

    const vinculo = await request(app)
      .post("/api/aluno/vincular-personal")
      .set("Cookie", aluno.cookie)
      .send({ personal_id: personal.id });
    expect(vinculo.status).toBe(201);

    await request(app)
      .patch(`/api/personal/vinculos/${vinculo.body.vinculo.id}`)
      .set("Cookie", personal.cookie)
      .send({ status: "active" });

    // Cria treino com gif_url vazio (simulando ficha salva antes de configurar mídia)
    const treino = await request(app)
      .post("/api/personal/treinos")
      .set("Cookie", personal.cookie)
      .send({
        titulo: "Treino Perna Legado",
        exercicios: [
          {
            exercise_id: "Barbell_Squat",
            nome: "Agachamento com Barra",
            grupo_muscular: "quadriceps",
            series_padrao: "3 × 12",
            reps_padrao: "12",
            descanso_padrao: "60s",
            gif_url: "",
          },
        ],
      });
    expect(treino.status).toBe(201);

    await request(app)
      .post("/api/personal/treinos/atribuir")
      .set("Cookie", personal.cookie)
      .send({
        treino_id: treino.body.treino.id,
        aluno_id: aluno.id,
        dias_semana: ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SAB"],
      });

    // Personal visualizando detalhe do treino recebe gif_url e images resolvidos
    const personalDetail = await request(app)
      .get(`/api/personal/treinos/${treino.body.treino.id}`)
      .set("Cookie", personal.cookie);
    expect(personalDetail.status).toBe(200);
    expect(personalDetail.body.exercicios[0].gif_url).toBe(
      "https://media.example.com/exercises/Barbell_Squat/0.jpg"
    );
    expect(personalDetail.body.exercicios[0].images).toEqual([
      "https://media.example.com/exercises/Barbell_Squat/0.jpg",
      "https://media.example.com/exercises/Barbell_Squat/1.jpg",
    ]);

    // Aluno visualizando treinos e dashboard também recebe gif_url e images resolvidos
    const alunoTreinos = await request(app)
      .get("/api/aluno/treinos")
      .set("Cookie", aluno.cookie);
    expect(alunoTreinos.status).toBe(200);
    expect(alunoTreinos.body.atribuidos[0].exercicios[0].gif_url).toBe(
      "https://media.example.com/exercises/Barbell_Squat/0.jpg"
    );
    expect(alunoTreinos.body.atribuidos[0].exercicios[0].images).toHaveLength(2);

    const alunoDash = await request(app)
      .get("/api/aluno/dashboard")
      .set("Cookie", aluno.cookie);
    expect(alunoDash.status).toBe(200);
    expect(alunoDash.body.treino_do_dia.exercicios[0].gif_url).toBe(
      "https://media.example.com/exercises/Barbell_Squat/0.jpg"
    );
  });

  it("todas as telas JSX importam os componentes e ícones utilizados (incluindo X em PersonalScreens)", () => {
    const screensDir = path.resolve(rootDir, "client", "src", "components", "screens");
    for (const file of fs.readdirSync(screensDir)) {
      if (!file.endsWith(".jsx")) continue;
      const src = fs.readFileSync(path.join(screensDir, file), "utf8");
      const tags = new Set([...src.matchAll(/<([A-Z][A-Za-z0-9_]*)\b/g)].map(m => m[1]));
      const defs = new Set(
        [...src.matchAll(/(?:function|class|const|let|var)\s+([A-Z][A-Za-z0-9_]*)/g)].map(
          m => m[1]
        )
      );
      const imps = new Set();
      for (const m of src.matchAll(/import\s+([\s\S]*?)\s+from\s+["']/g)) {
        for (const id of m[1].matchAll(/\b([A-Z][A-Za-z0-9_]*)\b/g)) {
          imps.add(id[1]);
        }
      }
      const missing = [...tags].filter(t => !defs.has(t) && !imps.has(t));
      expect(missing, `Componentes não importados em ${file}`).toEqual([]);
    }
  });

  it("ao aceitar vínculo do aluno, remove solicitações pendentes do mesmo aluno para outros personais e bloqueia nova solicitação", async () => {
    vi.stubEnv("CREF_SERVICE_URL", "");
    vi.stubEnv("CREF_MODE", "mock");

    const adminCookie = await createAdminCookie();
    const personalA = await registerUser(
      "personal",
      "personal_a@teste.com",
      "11144477735",
      { cref: "123456-G/SP" }
    );
    const personalB = await registerUser(
      "personal",
      "personal_b@teste.com",
      "39053344705",
      { cref: "654321-G/SP" }
    );
    const aluno = await registerUser("student", "aluno_duplo@teste.com", "52998224725");

    for (const p of [personalA, personalB]) {
      const ok = await request(app)
        .patch(`/api/admin/personais/${p.id}/validar-cref`)
        .set("Cookie", adminCookie)
        .send({ status_cref: "Validado", homologacao_manual: true });
      expect(ok.status, ok.body.error).toBe(200);
    }

    // Aluno envia solicitação para ambos os personais
    const reqA = await request(app)
      .post("/api/aluno/vincular-personal")
      .set("Cookie", aluno.cookie)
      .send({ personal_id: personalA.id });
    expect(reqA.status).toBe(201);

    const reqB = await request(app)
      .post("/api/aluno/vincular-personal")
      .set("Cookie", aluno.cookie)
      .send({ personal_id: personalB.id });
    expect(reqB.status).toBe(201);

    // Personal A aceita o aluno
    const acceptA = await request(app)
      .patch(`/api/personal/vinculos/${reqA.body.vinculo.id}`)
      .set("Cookie", personalA.cookie)
      .send({ status: "active" });
    expect(acceptA.status).toBe(200);

    // Solicitação do aluno deve sumir da lista e contagem de pendentes do Personal B
    const listaB = await request(app)
      .get("/api/personal/alunos")
      .set("Cookie", personalB.cookie);
    expect(listaB.status).toBe(200);
    expect(listaB.body.filter(a => a.vinculo_status === "pending")).toHaveLength(0);

    const dashB = await request(app)
      .get("/api/personal/dashboard")
      .set("Cookie", personalB.cookie);
    expect(dashB.status).toBe(200);
    expect(dashB.body.alunos_pendentes).toBe(0);

    // Aluno já vinculado não pode solicitar outro personal
    const retryB = await request(app)
      .post("/api/aluno/vincular-personal")
      .set("Cookie", aluno.cookie)
      .send({ personal_id: personalB.id });
    expect(retryB.status).toBe(409);
  });
});
