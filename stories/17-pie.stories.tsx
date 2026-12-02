import { type PeekProps, type ViewProps } from "@sincpro/web-composer";
import {
  createRegistry,
  EMPTY,
  openPanel,
  peek,
  push,
  Zone,
} from "@sincpro/web-composer/domain/index";
import { Button, Peek } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";

import { Demo } from "./contabilidad/demo";

const meta: Meta = {
  title: "Casos de uso/17 · El pie de una vista",
  parameters: {
    docs: {
      description: {
        component:
          "Una vista se dibuja dentro de **un `.sc-view`** —en la página, un panel, el vistazo, un modal o el cajón que trae una piel—: una **columna que llena su superficie**. Así el último hijo de una ficha se queda **al pie** aunque la ficha sea corta (`margin-top: auto`) y **se pega** al borde mientras una larga se desplaza (`position: sticky; bottom: 0`). Es lo que necesita la barra de acciones flotante de una ficha, el cuadro de texto de un chat o una barra de totales, en cualquier dominio.\n\nLos hijos de la vista **no se encogen** (una lista larga conserva su altura) y el mismo `.sc-view` es el **contenedor `sc-view`**: `@container sc-view` responde igual en todas las superficies, también en el cajón de una piel. La app no toca clases internas del composer.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

/* ── Una ficha con su barra de acciones al pie ─────────────────────────── */

/** Lo que haría una librería de diseño (web-ui: `mt-auto sticky bottom-0`), escrito a mano para
 *  que la historia no dependa de una versión suya. */
const ESTILO = `
.ficha-pie { margin-top: auto; position: sticky; bottom: 0; display: flex; gap: 8px; padding: 8px 12px; }
.ficha-medida { width: 50cqi; height: 1px; }
`;

const ficha = (id: string): ViewProps["resource"] => ({
  domain: "ficha",
  kind: "cuenta",
  id,
});

/** `corta`: cuatro campos. `larga`: cuarenta, más alta que cualquier superficie. */
function Cuenta({ resource }: ViewProps) {
  const campos = resource.id?.startsWith("larga") === true ? 40 : 4;
  return (
    <>
      <style href="ficha-pie" precedence="default">
        {ESTILO}
      </style>
      <dl className="flex flex-col gap-2 p-3">
        {Array.from({ length: campos }, (_, i) => (
          <div key={i} className="flex gap-2">
            <dt className="text-muted">Campo {i + 1}</dt>
            <dd>Valor</dd>
          </div>
        ))}
      </dl>
      <div className="ficha-medida" data-medida="" />
      <div
        role="toolbar"
        aria-label={`Acciones de ${resource.id ?? ""}`}
        className="ficha-pie bg-surface"
      >
        <Button>Guardar</Button>
        <Button>Descartar</Button>
      </div>
    </>
  );
}

const FICHAS = createRegistry([
  {
    domain: "ficha",
    kind: "cuenta",
    title: (ref) => `Cuenta ${ref.id ?? ""}`,
    load: async () => Cuenta,
  },
]);

/** Dónde termina lo que se ve de la superficie que tiene la vista: el borde de su contenido. */
function pieDeLaSuperficie(barra: HTMLElement): number {
  const vista = barra.closest<HTMLElement>(".sc-view")!;
  const superficie = vista.parentElement!;
  const caja = superficie.getBoundingClientRect();
  return caja.bottom - parseFloat(getComputedStyle(superficie).paddingBottom);
}

/** `50cqi` mide la mitad del contenedor `sc-view` más cercano: si es la vista, su ancho. Sin
 *  contenedor mediría la ventana. */
async function contenidaEnSuVista(barra: HTMLElement) {
  const vista = barra.closest<HTMLElement>(".sc-view")!;
  const medida = vista.querySelector<HTMLElement>("[data-medida]")!;
  const ancho = vista.getBoundingClientRect().width;
  await expect(ancho).toBeLessThan(window.innerWidth / 1.5);
  await expect(Math.abs(medida.getBoundingClientRect().width - ancho / 2)).toBeLessThan(1);
}

async function alPie(barra: HTMLElement) {
  await waitFor(() =>
    expect(
      Math.abs(barra.getBoundingClientRect().bottom - pieDeLaSuperficie(barra)),
    ).toBeLessThan(1),
  );
}

/** Una ficha corta en la página, otra en un panel lateral y otra en el vistazo: en las tres, la
 *  barra está al pie de su superficie, no bajo el último campo. */
export const CortaEnCadaSuperficie: Story = {
  render: () => (
    <Demo
      initial={peek(
        openPanel(push(EMPTY, ficha("corta")), ficha("corta-lado"), Zone.Right),
        ficha("corta-vistazo"),
      )}
      registry={FICHAS}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const id of ["corta", "corta-lado", "corta-vistazo"]) {
      const barra = await canvas.findByRole("toolbar", { name: `Acciones de ${id}` });
      await alPie(barra);
      const ultimo = within(barra.closest<HTMLElement>(".sc-view")!).getByText("Campo 4");
      await expect(
        barra.getBoundingClientRect().top - ultimo.getBoundingClientRect().bottom,
      ).toBeGreaterThan(100);
    }
    /* El vistazo y el panel son angostos: el contenedor de la vista es la vista, en los dos. */
    for (const id of ["corta-lado", "corta-vistazo"])
      await contenidaEnSuVista(
        await canvas.findByRole("toolbar", { name: `Acciones de ${id}` }),
      );
  },
};

/** Una ficha larga: la página se desplaza y la barra queda pegada al pie, arriba y abajo. Ningún
 *  hijo se encoge para caber. */
export const LargaSePegaAlPie: Story = {
  render: () => <Demo initial={push(EMPTY, ficha("larga"))} registry={FICHAS} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const barra = await canvas.findByRole("toolbar", { name: "Acciones de larga" });
    const pagina = canvasElement.querySelector<HTMLElement>("[data-page]")!;
    await expect(pagina.scrollHeight).toBeGreaterThan(pagina.clientHeight);
    await alPie(barra);

    const lista = barra.closest<HTMLElement>(".sc-view")!.querySelector("dl")!;
    await expect(lista.getBoundingClientRect().height).toBeGreaterThan(pagina.clientHeight);

    pagina.scrollTop = pagina.scrollHeight;
    await alPie(barra);
    await expect(canvas.getByText("Campo 40")).toBeVisible();
  },
};

/** El cajón lo pone la piel (el `Peek` de web-ui): la vista igual tiene su columna y su
 *  contenedor, porque el `.sc-view` lo pone el composer, no el cajón. */
const PIEL = {
  Peek: ({ title, onClose, actions, children }: PeekProps) => (
    <Peek open title={title} onClose={onClose} actions={actions}>
      {children}
    </Peek>
  ),
};

export const EnElCajonDeUnaPiel: Story = {
  render: () => (
    <Demo
      initial={peek(push(EMPTY, ficha("larga")), ficha("corta-piel"))}
      registry={FICHAS}
      skin={PIEL}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const barra = await canvas.findByRole("toolbar", { name: "Acciones de corta-piel" });
    await alPie(barra);
    await contenidaEnSuVista(barra);
  },
};
