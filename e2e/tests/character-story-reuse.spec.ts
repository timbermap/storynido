import { expect, test, type Page } from '@playwright/test';

import { addPhotoFromTile, signInAtGate, uniqueEmail } from './helpers';

test.skip(({ isMobile }) => isMobile, 'Alcanza con escritorio.');

const heading = (page: Page, text: string) =>
  expect(page.locator('h1').first()).toContainText(text, { timeout: 30_000 });
const next = (page: Page) => page.getByRole('button', { name: 'Siguiente' }).click();

/** Desde el perfil: «Crear un cuento con…» → Familias → el personaje ya elegido → Siguiente. */
async function storyFromProfile(page: Page, name: string) {
  await page.getByRole('button', { name: `Crear un cuento con ${name}` }).click();
  await heading(page, `¿Qué creamos con ${name}?`);
  await page.locator('main a[data-track-line="families"]').click();
  await heading(page, 'Cuéntanos sobre el protagonista');
  await expect(page.locator('#child-name')).toHaveValue(name);
  await next(page);
}

test('personaje con dibujo aprobado: el cuento usa ese dibujo, sin fotos ni rasgos que elegir', async ({
  page,
}) => {
  test.slow();
  await page.goto('/es/crear?line=families');
  await page.getByRole('button', { name: 'Solo las necesarias' }).click();
  await signInAtGate(page, uniqueEmail('con-dibujo'));

  await page.goto('/es/mis-cuentos/personajes/nuevo');
  await page.locator('#new-child-name').fill('Lu');
  await page.locator('label', { hasText: 'Sin foto, con sus rasgos' }).click();
  for (const label of ['Morena', 'Negro', 'Corto', 'Rizado', 'Verdes']) {
    await page.locator('label', { hasText: label }).first().click();
  }
  await page.getByRole('button', { name: 'Guardar personaje' }).click();
  await heading(page, 'Lu');
  await page.getByRole('button', { name: 'Crear su dibujo' }).first().click();
  await expect(page.getByText('El nuevo', { exact: true })).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Usar este dibujo' }).click();
  await expect(page.getByText('El nuevo', { exact: true })).toHaveCount(0);

  await storyFromProfile(page, 'Lu');
  // El paso del personaje muestra su dibujo y sigue directo.
  await heading(page, 'Así se ve Lu');
  await expect(page.getByText('Usamos el dibujo de Lu')).toBeVisible();
  await expect(page.getByRole('img', { name: 'El dibujo de Lu' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Elegir fotos' })).toHaveCount(0);
  await next(page);
  await heading(page, 'Elige la aventura');

  // Hasta la muestra: con su dibujo de siempre no se vuelve a dibujar ni a aprobar.
  await page.locator('label', { hasText: 'La gran aventura espacial' }).click();
  await next(page);
  await heading(page, '¿Qué quieres que aprenda?');
  await page.locator('label', { hasText: 'Compartir' }).click();
  await next(page);
  await heading(page, 'Hazlo realmente suyo');
  await next(page);
  await heading(page, 'Elige el estilo de ilustración');
  await page.locator('label', { hasText: 'Acuarela' }).click();
  await next(page);
  await heading(page, '¡Todo listo para la vista previa!');
  // La espera dice cuánto suele tardar (los tiempos medidos, sin segundos que corren).
  await page.route('**/v1/books/*/preview', async (route) => {
    if (route.request().method() === 'POST') {
      await new Promise((resolve) => setTimeout(resolve, 2500));
    }
    await route.continue();
  });
  await page.getByRole('button', { name: 'Crear la vista previa gratis' }).click();
  // DECISIONS 262: barra de avance con el tiempo típico medido (los minutos dependen de los datos).
  await expect(page.getByRole('progressbar', { name: 'Avance' })).toBeVisible();
  await expect(
    page.getByText(/Suele tardar|Faltan? (unos|alrededor)|Falta poco/).first(),
  ).toBeVisible();
  await expect(page.locator('body')).toContainText('Usamos el dibujo de Lu', {
    timeout: 120_000,
  });
  await expect(page.locator('body')).not.toContainText('Así vamos a dibujar a Lu');
  await expect(page.getByRole('button', { name: 'Sí, es así' })).toHaveCount(0);
  // La muestra lista: sin la pastilla del «último ajuste», el libro arriba y «Quiero este libro»
  // siempre a la vista en la barra de abajo.
  await expect(page.getByText('Este es el último ajuste incluido.')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Quiero este libro' }).last()).toBeInViewport();
  await expect(
    page.getByText('Puedes editar los textos de cada página antes de pedirlo.'),
  ).toBeVisible();
  const sample = page.url();

  // «Ajustar el parecido» lleva a su perfil y desde ahí se vuelve a la muestra.
  await page.getByRole('link', { name: 'Ajustar el parecido' }).click();
  await heading(page, 'Lu');
  await page.getByRole('link', { name: 'Volver a la muestra' }).click();
  await expect(page).toHaveURL(sample);
  await page.getByRole('link', { name: 'Ajustar el parecido' }).click();
  await heading(page, 'Lu');

  // Otro cuento: «Cambiar» → sin foto, con sus rasgos: vuelve al paso de siempre.
  await storyFromProfile(page, 'Lu');
  await heading(page, 'Así se ve Lu');
  await page.getByRole('button', { name: 'Cambiar' }).click();
  await page.getByRole('button', { name: 'Sin foto, con sus rasgos' }).click();
  await heading(page, 'Elige cómo se ve');
});

test('personaje con fotos subidas desde su perfil (sin dibujo): el cuento ofrece usarlas', async ({
  page,
}) => {
  test.slow();
  await page.goto('/es/crear?line=families');
  await page.getByRole('button', { name: 'Solo las necesarias' }).click();
  await signInAtGate(page, uniqueEmail('con-fotos'));

  await page.goto('/es/mis-cuentos/personajes/nuevo');
  await page.locator('#new-child-name').fill('Teo');
  await addPhotoFromTile(page, { consent: true });
  await page.getByRole('button', { name: 'Guardar personaje' }).click();
  await heading(page, 'Teo');
  await expect(page.getByRole('img', { name: 'Foto 1 de Teo' })).toBeVisible({ timeout: 60_000 });

  await storyFromProfile(page, 'Teo');
  await heading(page, 'Sube de 1 a 3 fotos');
  const reused = page.locator('fieldset', { hasText: 'Fotos de Teo que ya tenemos' });
  await expect(reused).toBeVisible();
  await expect(reused.locator('img')).toHaveCount(1);
  await expect(page.getByRole('radio', { name: 'Usar estas fotos' })).toBeChecked();
  await next(page);
  await heading(page, 'Elige la aventura');
});

test('con un personaje de Familias se puede crear en Profesionales: activa la cuenta y sigue con él', async ({
  page,
}) => {
  test.slow();
  await page.goto('/es/crear?line=families');
  await page.getByRole('button', { name: 'Solo las necesarias' }).click();
  await signInAtGate(page, uniqueEmail('a-pro'));

  await page.goto('/es/mis-cuentos/personajes/nuevo');
  await page.locator('#new-child-name').fill('Nico');
  await page.locator('label', { hasText: 'Sin foto, con sus rasgos' }).click();
  for (const label of ['Morena', 'Negro', 'Corto', 'Rizado', 'Verdes']) {
    await page.locator('label', { hasText: label }).first().click();
  }
  await page.getByRole('button', { name: 'Guardar personaje' }).click();
  await heading(page, 'Nico');
  await page.getByRole('button', { name: 'Crear un cuento con Nico' }).click();
  await heading(page, '¿Qué creamos con Nico?');
  await page.locator('main a[data-track-line="professionals"]').click();
  // Cuenta de familia: primero se activa la cuenta Pro, y el personaje sigue elegido.
  await page.locator('main select').first().selectOption('teacher', { timeout: 30_000 });
  await page.getByRole('button', { name: 'Guardar y continuar' }).click();
  await heading(page, '¿Para quién es el cuento?');
  // Sin alias propio: se precarga con su nombre (se puede cambiar).
  await expect(page.locator('#child-alias')).toHaveValue('Nico');
  await next(page);
  await expect(page.locator('body')).not.toContainText('Escribe un alias para continuar.');
});

/** Lu, con sus rasgos y su dibujo aprobado en el perfil (cuenta nueva). */
async function luWithDrawing(page: Page, email: string) {
  await page.goto('/es/crear?line=families');
  await page.getByRole('button', { name: 'Solo las necesarias' }).click();
  await signInAtGate(page, uniqueEmail(email));
  await page.goto('/es/mis-cuentos/personajes/nuevo');
  await page.locator('#new-child-name').fill('Lu');
  await page.locator('label', { hasText: 'Sin foto, con sus rasgos' }).click();
  for (const label of ['Morena', 'Negro', 'Corto', 'Rizado', 'Verdes']) {
    await page.locator('label', { hasText: label }).first().click();
  }
  await page.getByRole('button', { name: 'Guardar personaje' }).click();
  await heading(page, 'Lu');
  await page.getByRole('button', { name: 'Crear su dibujo' }).first().click();
  await expect(page.getByText('El nuevo', { exact: true })).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Usar este dibujo' }).click();
  await expect(page.getByText('El nuevo', { exact: true })).toHaveCount(0);
}

test('Celebraciones con un personaje guardado: con su chip, usa su dibujo', async ({ page }) => {
  test.slow();
  await luWithDrawing(page, 'fiesta-chip');
  await page.goto('/es/crear?line=events&tema=Campeones');
  await heading(page, '¿Quién es el protagonista de la fiesta?');
  await page.locator('label', { hasText: /^Lu$/ }).click();
  await next(page);
  await heading(page, 'Así se ve Lu');
});

test('Celebraciones: escribir el nombre de un personaje guardado lo ofrece y lo usa (sin duplicarlo)', async ({
  page,
}) => {
  test.slow();
  await luWithDrawing(page, 'fiesta-nombre');
  await page.goto('/es/crear?line=events&tema=Campeones');
  await heading(page, '¿Quién es el protagonista de la fiesta?');
  await page.locator('#child-name').fill('lu');
  await expect(page.getByText('Ya tienes a Lu guardado')).toBeVisible();
  await next(page);
  await heading(page, 'Así se ve Lu');
});

test('Celebraciones con un personaje con fotos del perfil: «Usar estas fotos», sin pedir otra', async ({
  page,
}) => {
  test.slow();
  await page.goto('/es/crear?line=families');
  await page.getByRole('button', { name: 'Solo las necesarias' }).click();
  await signInAtGate(page, uniqueEmail('fiesta-fotos'));

  await page.goto('/es/mis-cuentos/personajes/nuevo');
  await page.locator('#new-child-name').fill('Teo');
  await addPhotoFromTile(page, { consent: true });
  await page.getByRole('button', { name: 'Guardar personaje' }).click();
  await heading(page, 'Teo');
  await expect(page.getByRole('img', { name: 'Foto 1 de Teo' })).toBeVisible({ timeout: 60_000 });

  await page.goto('/es/crear?line=events&tema=Campeones');
  await heading(page, '¿Quién es el protagonista de la fiesta?');
  await page.locator('label', { hasText: /^Teo$/ }).click();
  await next(page);
  await heading(page, 'Sube de 1 a 3 fotos');
  await expect(page.locator('fieldset', { hasText: 'Fotos de Teo que ya tenemos' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Usar estas fotos' })).toBeChecked();
});
