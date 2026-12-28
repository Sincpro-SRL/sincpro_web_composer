import { useView, type ViewProps } from "@sincpro/web-composer";
import {
  createRegistry,
  Destination,
  EMPTY,
  push,
  type ViewSpec,
} from "@sincpro/web-composer/domain/index";
import { Button } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentType, useMemo } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Demo } from "./contabilidad/demo";

const meta: Meta = {
  title: "Casos de uso/19 · Abrir sin esperar",
  parameters: {
    docs: {
      description: {
        component:
          "Lo que ya está en memoria **se ve al abrirlo**. Cada vista entrega su código con `load`: la primera vez se espera a que llegue —ni un instante más—, y desde entonces abrir otra ficha del mismo tipo no muestra ningún «cargando…». Si el código no llegó, se dice; y al abrirla de nuevo, se vuelve a pedir.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

const pedido = (id: string) => ({ domain: "ventas", kind: "pedido", id });

function Pedidos() {
  const { api } = useView();
  return (
    <div className="flex gap-2 p-4">
      {["P-1", "P-2"].map((id) => (
        <Button key={id} role="secondary" size="sm" onClick={() => api.open(pedido(id))}>
          {`Abrir ${id}`}
        </Button>
      ))}
      {["P-1", "P-2"].map((id) => (
        <Button
          key={id}
          role="secondary"
          size="sm"
          onClick={() => api.open(pedido(id), { to: Destination.Peek })}
        >
          {`Mirar ${id}`}
        </Button>
      ))}
    </div>
  );
}

function Pedido({ resource, api }: ViewProps) {
  return (
    <div className="flex flex-col items-start gap-2 p-4">
      <p>{`Ficha del pedido ${resource.id}`}</p>
      <Button role="secondary" size="sm" onClick={() => api.back()}>
        Volver
      </Button>
    </div>
  );
}

/** Two views of its own per story: what one story loaded is not in memory for the next. */
function Ventas({ load }: { load: () => Promise<ComponentType<ViewProps>> }) {
  const registry = useMemo(() => {
    const sales = { domain: "ventas" };
    const views: ViewSpec[] = [
      { ...sales, kind: "pedidos", title: () => "Pedidos", load: async () => Pedidos },
      { ...sales, kind: "pedido", title: (ref) => ref.id ?? "Pedido", load },
    ];
    return createRegistry(views);
  }, [load]);
  return (
    <Demo initial={push(EMPTY, { domain: "ventas", kind: "pedidos" })} registry={registry} />
  );
}

/** What the browser had to paint before `text` was there. */
async function framesUntil(canvas: ReturnType<typeof within>, text: string): Promise<number> {
  for (let frames = 0; frames < 60; frames += 1) {
    if (canvas.queryByText(text) !== null) return frames;
    await new Promise((painted) => requestAnimationFrame(painted));
  }
  return 60;
}

const inMemory = async () => Pedido;

export const LoQueYaLlegoSeVeAlAbrirlo: Story = {
  render: () => <Ventas load={inMemory} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // The first time its module answers at once: it is on screen before a couple of frames, not
    // after the 300 ms React holds what follows a «loading».
    await userEvent.click(await canvas.findByRole("button", { name: "Abrir P-1" }));
    await expect(await framesUntil(canvas, "Ficha del pedido P-1")).toBeLessThan(4);

    // From then on, no «loading» at all: the click left it drawn.
    await userEvent.click(canvas.getByRole("button", { name: "Volver" }));
    await userEvent.click(await canvas.findByRole("button", { name: "Abrir P-2" }));
    await expect(canvas.getByText("Ficha del pedido P-2")).toBeVisible();
  },
};

/** The first request of the module is lost; the second one arrives. */
function unreliable(): () => Promise<ComponentType<ViewProps>> {
  let requests = 0;
  return async () => {
    requests += 1;
    if (requests === 1) throw new Error("se cortó la conexión");
    return Pedido;
  };
}

function SeCorta() {
  const load = useMemo(unreliable, []);
  return <Ventas load={load} />;
}

/** (Etiquetada `throws`: la primera vez falla a propósito.) */
export const OtroRegistroVuelveAPedirla: Story = {
  tags: ["throws"],
  render: () => <SeCorta />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole("button", { name: "Mirar P-1" }));
    await expect(await canvas.findByText("Esta vista no se pudo dibujar")).toBeVisible();

    // In the same place, without closing it.
    await userEvent.click(canvas.getByRole("button", { name: "Mirar P-2" }));
    await expect(await canvas.findByText("Ficha del pedido P-2")).toBeVisible();
  },
};

/** One that fails before it answers: not a module that did not come, a mistake in the `load`. */
const broken = (): Promise<ComponentType<ViewProps>> => {
  throw new Error("no hay vista de pedidos");
};

/** (Etiquetada `throws`: falla a propósito.) */
export const UnaQueFallaAntesDePedirSeDiceEnSuLugar: Story = {
  tags: ["throws"],
  render: () => <Ventas load={broken} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const look = await canvas.findByRole("button", { name: "Mirar P-1" });
    await userEvent.click(look);
    await expect(await canvas.findByText("Esta vista no se pudo dibujar")).toBeVisible();
    // The rest of the workspace is still there.
    await expect(look).toBeVisible();
  },
};

/** (Etiquetada `throws`: la primera vez falla a propósito.) */
export const LoQueNoLlegoSeVuelveAPedir: Story = {
  tags: ["throws"],
  render: () => <SeCorta />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const look = await canvas.findByRole("button", { name: "Mirar P-1" });
    await userEvent.click(look);
    await expect(await canvas.findByText("Esta vista no se pudo dibujar")).toBeVisible();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("complementary")).toBeNull());
    await userEvent.click(look);
    await expect(await canvas.findByText("Ficha del pedido P-1")).toBeVisible();
  },
};
