import { type ComposerSkin } from "@sincpro/web-composer";
import {
  createRegistry,
  EMPTY,
  openPanel,
  push,
  Zone,
} from "@sincpro/web-composer/domain/index";
import { Peek } from "@sincpro/web-ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppWindow, ArrowLeft, Eye, PanelRight, Search, X } from "lucide-react";
import { expect, userEvent, within } from "storybook/test";

import { auditoria, Demo } from "./contabilidad/demo";

const meta: Meta = {
  title: "Casos de uso/11 · Tu diseño sobre el composer",
  parameters: {
    docs: {
      description: {
        component:
          "El composer pone el **comportamiento** y una piel mínima para funcionar solo. El **diseño es de la app**: los colores van por variables `--sc-*`, y con `skin` se cambian los íconos y las piezas — acá, los íconos de lucide y el cajón `Peek` de web-ui. Un ícono ajeno se dibuja al tamaño del composer (`--sc-icon`, 14px), no al suyo. Lo que no se pasa queda como viene. El composer no importa nada de esto: lo recibe.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

/** La piel de una app que dibuja con web-ui y lucide. Una pieza por vez; el resto, por defecto. */
const SKIN: ComposerSkin = {
  icons: {
    close: X,
    back: ArrowLeft,
    search: Search,
    peek: Eye,
    right: PanelRight,
    window: AppWindow,
  },
  Peek: ({ title, onClose, actions, children }) => (
    <Peek open title={title} onClose={onClose} actions={actions}>
      {children}
    </Peek>
  ),
};

export const ConLaPielDeLaApp: Story = {
  render: () => <Demo initial={auditoria()} skin={SKIN} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const frame = await canvas.findByRole("region", { name: "Asiento seleccionado" });
    const icon = frame.querySelector<SVGElement>(".sc-control svg.lucide");
    await expect(icon).not.toBeNull();
    /* lucide draws at 24px; in a control it is drawn at the composer's size, like its own. */
    await expect(Math.round(icon!.getBoundingClientRect().width)).toBe(14);

    const [link] = await canvas.findAllByRole("button", { name: /^FAC-2026-0012$/ });
    link!.focus();
    await userEvent.keyboard(" ");
    const drawer = await canvas.findByRole("complementary");
    await expect(within(drawer).getByText("vista previa")).toBeInTheDocument();
  },
};

/* ── El foco de un campo ───────────────────────────────────────────────── */

/** Un campo enmarcado, como los de cualquier sistema de diseño: el foco lo dice el marco, y el
 *  `<input>` de adentro dice que no lleva anillo propio. */
function Buscador() {
  return (
    <div className="m-4 flex h-(--size-control-md) w-64 items-center overflow-hidden rounded-control border border-line-strong bg-surface focus-within:border-primary">
      <input
        aria-label="Buscar"
        className="h-full min-w-0 flex-1 bg-transparent px-2 text-meta text-ink outline-0"
      />
      <span className="px-2">▾</span>
    </div>
  );
}

const BUSCADOR = createRegistry([
  { domain: "app", kind: "buscador", title: () => "Buscador", load: async () => Buscador },
]);

/** El anillo del composer es de lo que dibuja el composer. Lo que dibuja una vista dice su foco
 *  a su manera: la hoja del composer no le gana a las clases de la app. */
export const ElFocoDeUnCampoEsDeLaApp: Story = {
  render: () => (
    <Demo
      initial={openPanel(
        push(EMPTY, { domain: "app", kind: "buscador" }),
        { domain: "app", kind: "buscador", id: "al-lado" },
        Zone.Right,
      )}
      registry={BUSCADOR}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const [field] = await canvas.findAllByRole("textbox", { name: "Buscar" });
    await userEvent.click(field!);
    await expect(field).toHaveFocus();
    await expect(getComputedStyle(field!).outlineWidth).toBe("0px");

    /* What the composer draws keeps its ring: from the keyboard it has to be seen. */
    const control = canvasElement.querySelector<HTMLElement>(".sc-frame .sc-control");
    control!.focus();
    await expect(getComputedStyle(control!).outlineWidth).toBe("2px");
  },
};
