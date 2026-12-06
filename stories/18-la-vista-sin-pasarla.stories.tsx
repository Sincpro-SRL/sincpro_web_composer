import { useView, useViewOrNull } from "@sincpro/web-composer";
import { createRegistry, EMPTY, push } from "@sincpro/web-composer/domain/index";
import { Button } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { Demo } from "./contabilidad/demo";

const meta: Meta = {
  title: "Casos de uso/18 · La vista, sin pasarla de mano en mano",
  parameters: {
    docs: {
      description: {
        component:
          "Cada vista recibe `resource` y `api` en su raíz. Un bloque de adentro —el que abre un registro relacionado, el que mira la superficie— los lee con **`useView()`** en lugar de recibirlos de cada capa intermedia. Fuera de una vista, `useView()` avisa; `useViewOrNull()` devuelve `null` para lo que también funciona solo.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

/** Three layers down, it neither receives `api` nor `resource`: it reads the view. */
function AbrirSuCliente() {
  const { api, resource } = useView();
  return (
    <Button
      role="secondary"
      size="sm"
      onClick={() => api.open({ domain: "ventas", kind: "cliente", id: `de-${resource.id}` })}
    >
      Ver el cliente de {resource.id}
    </Button>
  );
}

/** A layer in between that knows nothing of the workspace. */
function Cuerpo() {
  return (
    <section className="flex flex-col gap-2 p-4">
      <p className="text-meta">Un bloque intermedio, sin props del espacio de trabajo.</p>
      <AbrirSuCliente />
    </section>
  );
}

/** The view's root does not hand anything down. */
function Pedido() {
  return <Cuerpo />;
}

function Cliente() {
  const { resource } = useView();
  return <p className="p-4">Cliente {resource.id}</p>;
}

const REGISTRY = createRegistry([
  {
    domain: "ventas",
    kind: "pedido",
    title: (ref) => `Pedido ${ref.id ?? ""}`,
    load: async () => Pedido,
  },
  {
    domain: "ventas",
    kind: "cliente",
    title: (ref) => `Cliente ${ref.id ?? ""}`,
    load: async () => Cliente,
  },
]);

export const UnBloqueLeeSuVista: Story = {
  render: () => (
    <Demo
      initial={push(EMPTY, { domain: "ventas", kind: "pedido", id: "P-0042" })}
      registry={REGISTRY}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // The block reads the reference its view was opened with…
    const boton = await canvas.findByRole("button", { name: "Ver el cliente de P-0042" });
    // …and its API: it opens a record without anyone handing it down.
    await userEvent.click(boton);
    await expect(await canvas.findByText("Cliente de-P-0042")).toBeVisible();
  },
};

/** Outside a view: `useViewOrNull()` is `null`, and the component works alone. */
function FueraDeUnaVista() {
  const view = useViewOrNull();
  return <p>{view === null ? "Fuera de una vista" : `En ${view.resource.kind}`}</p>;
}

export const FueraDeUnaVistaEsNull: Story = {
  render: () => <FueraDeUnaVista />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("Fuera de una vista")).toBeVisible();
  },
};
