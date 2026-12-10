import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createApp } from '../src/app';

async function startTestServer() {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'caloriq-test-'));
  const dataFilePath = path.join(tmpDir, 'db.json');
  const prevGeminiKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  const app = createApp({ dataFilePath });
  const server = http.createServer(app);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Falha ao obter porta do servidor de teste.');
  }

  const baseUrl = `http://127.0.0.1:${address.port}`;

  const cleanup = async () => {
    if (prevGeminiKey !== undefined) {
      process.env.GEMINI_API_KEY = prevGeminiKey;
    }
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    await fs.rm(tmpDir, { recursive: true, force: true });
  };

  return { baseUrl, cleanup };
}

test('Fluxo completo da API CaloriQ: perfil, metas, refeições, água, foto demo e chat', async (t) => {
  const { baseUrl, cleanup } = await startTestServer();
  t.after(cleanup);

  // 1. Web UI servida na raiz
  const homeRes = await fetch(`${baseUrl}/`);
  assert.equal(homeRes.status, 200);
  const homeHtml = await homeRes.text();
  assert.match(homeHtml, /CaloriQ/);

  // 2. Perfil GET & PUT + validação não-negativa
  const profileGet = await fetch(`${baseUrl}/api/profile`);
  assert.equal(profileGet.status, 200);
  const initialProfile = await profileGet.json();
  assert.equal(typeof initialProfile.nome, 'string');

  const profilePut = await fetch(`${baseUrl}/api/profile`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome: 'Maria Silva', pesoKg: 64.5, avatar: '🥑' }),
  });
  assert.equal(profilePut.status, 200);
  const updatedProfile = await profilePut.json();
  assert.equal(updatedProfile.nome, 'Maria Silva');
  assert.equal(updatedProfile.pesoKg, 64.5);
  assert.equal(updatedProfile.avatar, '🥑');

  const badProfile = await fetch(`${baseUrl}/api/profile`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pesoKg: -5 }),
  });
  assert.equal(badProfile.status, 400);

  // 3. Metas GET & PUT + validação não-negativa
  const goalsGet = await fetch(`${baseUrl}/api/goals`);
  assert.equal(goalsGet.status, 200);

  const goalsPut = await fetch(`${baseUrl}/api/goals`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      calorias: 2100,
      proteinasG: 150,
      carboidratosG: 230,
      gordurasG: 65,
      aguaMl: 2800,
    }),
  });
  assert.equal(goalsPut.status, 200);
  const updatedGoals = await goalsPut.json();
  assert.equal(updatedGoals.calorias, 2100);
  assert.equal(updatedGoals.aguaMl, 2800);

  const badGoals = await fetch(`${baseUrl}/api/goals`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ calorias: -100 }),
  });
  assert.equal(badGoals.status, 400);

  // 4. CRUD de refeições + validação não-negativa
  const testDate = '2026-12-10';
  const badMeal = await fetch(`${baseUrl}/api/meals`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nome: 'Teste inválido',
      tipo: 'Almoço',
      data: testDate,
      porcoes: 1,
      calorias: -50,
      proteinasG: 10,
      carboidratosG: 10,
      gordurasG: 5,
    }),
  });
  assert.equal(badMeal.status, 400);

  const createMealRes = await fetch(`${baseUrl}/api/meals`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nome: 'Salmão com batata-doce',
      tipo: 'Jantar',
      data: testDate,
      horario: '19:30',
      porcoes: 1.5,
      calorias: 520,
      proteinasG: 38,
      carboidratosG: 45,
      gordurasG: 20,
    }),
  });
  assert.equal(createMealRes.status, 201);
  const createdMeal = await createMealRes.json();
  assert.equal(createdMeal.nome, 'Salmão com batata-doce');

  const listMealsRes = await fetch(`${baseUrl}/api/meals?date=${testDate}`);
  assert.equal(listMealsRes.status, 200);
  const mealsList = await listMealsRes.json();
  assert.ok(mealsList.some((m: { id: string }) => m.id === createdMeal.id));

  const updateMealRes = await fetch(`${baseUrl}/api/meals/${createdMeal.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ calorias: 540, porcoes: 2 }),
  });
  assert.equal(updateMealRes.status, 200);
  const updatedMeal = await updateMealRes.json();
  assert.equal(updatedMeal.calorias, 540);
  assert.equal(updatedMeal.porcoes, 2);

  const deleteMealRes = await fetch(`${baseUrl}/api/meals/${createdMeal.id}`, {
    method: 'DELETE',
  });
  assert.equal(deleteMealRes.status, 204);

  const afterDeleteGet = await fetch(`${baseUrl}/api/meals/${createdMeal.id}`);
  assert.equal(afterDeleteGet.status, 404);

  // 5. Hidratação (GET / POST adicionar / POST definir / validação negativa)
  const initialWaterRes = await fetch(`${baseUrl}/api/water?date=${testDate}`);
  assert.equal(initialWaterRes.status, 200);
  const initialWater = await initialWaterRes.json();

  const waterAdd1 = await fetch(`${baseUrl}/api/water`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ quantidadeMl: 350, data: testDate, modo: 'adicionar' }),
  });
  assert.equal(waterAdd1.status, 201);
  const waterAfterAdd = await waterAdd1.json();
  assert.equal(waterAfterAdd.totalMl, initialWater.totalMl + 350);

  const waterSet = await fetch(`${baseUrl}/api/water`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ quantidadeMl: 1200, data: testDate, modo: 'definir' }),
  });
  assert.equal(waterSet.status, 201);
  const waterAfterSet = await waterSet.json();
  assert.equal(waterAfterSet.totalMl, 1200);

  const waterNeg = await fetch(`${baseUrl}/api/water`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ quantidadeMl: -2000, data: testDate, modo: 'adicionar' }),
  });
  assert.equal(waterNeg.status, 400);

  // 6. Análise de foto em modo demonstração + fluxo de revisão manual (não auto-salva)
  const beforePhotoMeals = await (await fetch(`${baseUrl}/api/meals?date=${testDate}`)).json();
  const analyzeRes = await fetch(`${baseUrl}/api/analyze-photo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: 'almoco-frango.jpg',
      description: 'Arroz, feijão e frango grelhado',
    }),
  });
  assert.equal(analyzeRes.status, 200);
  const estimate = await analyzeRes.json();
  assert.equal(estimate.isDemo, true);
  assert.equal(estimate.modo, 'demonstracao');
  assert.ok(estimate.calorias > 0);
  assert.ok(Array.isArray(estimate.itens) && estimate.itens.length > 0);
  assert.match(estimate.avisoClinico, /não substituem/i);

  // Garante que a análise apenas retorna estimativa para revisão e não grava automaticamente
  const afterPhotoMeals = await (await fetch(`${baseUrl}/api/meals?date=${testDate}`)).json();
  assert.equal(afterPhotoMeals.length, beforePhotoMeals.length);

  // Usuário confirma após revisão manual
  const confirmMealRes = await fetch(`${baseUrl}/api/meals`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nome: estimate.nomeSugerido,
      tipo: estimate.tipoSugerido,
      data: testDate,
      porcoes: estimate.porcoes,
      calorias: estimate.calorias,
      proteinasG: estimate.proteinasG,
      carboidratosG: estimate.carboidratosG,
      gordurasG: estimate.gordurasG,
      itens: estimate.itens,
      origem: 'demo',
    }),
  });
  assert.equal(confirmMealRes.status, 201);

  // 7. Chat simples sobre alimentos
  const chatRes = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Quantas calorias tem 1 ovo?' }),
  });
  assert.equal(chatRes.status, 200);
  const chatJson = await chatRes.json();
  assert.equal(chatJson.isDemo, true);
  assert.match(chatJson.resposta, /ovo/i);
  assert.match(chatJson.avisoClinico, /não substituem/i);
});
