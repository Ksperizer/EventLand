import { expect, type Page, test } from '@playwright/test';

async function openStation(page: Page): Promise<void> {
  await page.goto('/poste');
  await page.getByLabel('Clé du poste').fill('cle-de-test');
  await page.getByRole('button', { name: 'Ouvrir' }).click();
}

test('a visitor creates a character, speeds it up and sees it on the big screen', async ({ context }) => {
  const errors: string[] = [];
  context.on('weberror', (error) => errors.push(error.error().message));
  context.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  context.on('dialog', (dialog) => errors.push(`dialog: ${dialog.message()}`));

  const screen = await context.newPage();
  await screen.goto('/ecran');
  await expect(screen.getByText('Viens au poste de code')).toBeVisible();
  const station = await context.newPage();
  await openStation(station);
  await station.getByRole('button', { name: 'Créer un personnage ici' }).click();
  await station.getByRole('button', { name: 'violet' }).click();
  await station.getByRole('button', { name: 'Envoyer sur le grand écran' }).click();

  const program = station.getByLabel('Programme du personnage');
  await expect(program).toHaveValue(/couleur = "violet"[\s\S]*vitesse = 2/);
  const code = await station.locator('#own-code').innerText();

  // The value of "vitesse" is selected: typing replaces 2 by 20.
  await program.pressSequentially('20');
  await expect(screen.locator('#lines')).toHaveText('vitesse = 2 → vitesse = 20', { timeout: 1000 });

  const feedback = station.locator('#feedback');
  await program.fill('vitesse =');
  await expect(feedback).toHaveText('Ligne 1 : il manque une valeur après le signe égal');
  for (const input of ['<script>alert(1)</script>', 'x'.repeat(10_000)]) {
    await program.fill(input);
    await expect(feedback).toContainText(/Ligne 1|trop long/);
  }
  await program.fill('');
  await expect(feedback).toHaveText('C’est appliqué : regarde le grand écran !');

  await station.getByRole('button', { name: 'Annuler ma modification' }).click();
  await expect(program).toHaveValue(/vitesse = 2\n/);
  await station.getByRole('button', { name: 'Voir ce qui se cache derrière' }).click();
  await expect(station.locator('#source')).toContainText('export function applySpeed');

  await station.getByRole('button', { name: 'Suivant' }).click();
  await station.getByLabel('Ton code à 4 caractères').fill(code.toLowerCase());
  await station.getByRole('button', { name: 'C’est parti' }).click();
  await expect(program).toHaveValue(/couleur = "violet"/);
  expect(errors).toEqual([]);
});

test('the station refuses a wrong key', async ({ page }) => {
  await page.goto('/poste');
  await page.getByLabel('Clé du poste').fill('mauvaise');
  await page.getByRole('button', { name: 'Ouvrir' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Clé incorrecte' })).toBeVisible();
  await expect(page.getByLabel('Clé du poste')).toHaveValue('');
});

test('the station returns home after a minute without anyone', async ({ page }) => {
  test.slow(); // every animation frame of that minute is simulated
  await page.clock.install();
  await openStation(page);
  await page.getByRole('button', { name: 'Créer un personnage ici' }).click();
  await page.clock.runFor(52_000);
  await expect(page.getByText('Retour à l’accueil dans')).toBeVisible();
  await page.clock.runFor(10_000);
  await expect(page.getByRole('button', { name: 'Créer un personnage ici' })).toBeVisible();
});

test('the screen stays fluid with sixty characters', async ({ page }) => {
  await page.goto('/poste');
  await page.evaluate(async () => {
    for (let i = 0; i < 60; i += 1) {
      await new Promise<void>((done) => {
        const socket = new WebSocket(`ws://${location.host}/ws`);
        socket.onopen = () => {
          socket.send(JSON.stringify({ type: 'bonjour', role: 'poste', cle: 'cle-de-test' }));
          socket.send(JSON.stringify({
            type: 'creer', couleur: 'vert', accessoire: 'couronne', mouvement: 'bondissant', pseudonyme: 'Renard Malin 10',
          }));
        };
        socket.onmessage = ({ data }) => {
          if (JSON.parse(data).type !== 'cree') return;
          socket.close();
          done();
        };
      });
    }
  });
  await page.goto('/ecran');
  const framesPerSecond = await page.evaluate(() => new Promise<number>((resolve) => {
    const start = performance.now();
    let frames = 0;
    const count = () => {
      frames += 1;
      if (performance.now() - start < 3000) requestAnimationFrame(count);
      else resolve(frames / 3);
    };
    requestAnimationFrame(count);
  }));
  console.log(`images par seconde avec 60 personnages : ${framesPerSecond.toFixed(1)}`);
  expect(framesPerSecond).toBeGreaterThanOrEqual(50);
});
