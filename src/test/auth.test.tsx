import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/auth";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return { ...actual, useNavigate: () => mocks.navigate };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      signInWithPassword: mocks.signInWithPassword,
      signUp: mocks.signUp,
    },
  },
}));

vi.mock("sonner", () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess },
}));

function fillAndSubmit(email: string, password: string) {
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Senha"), { target: { value: password } });
  const form = document.querySelector("form");
  if (!(form instanceof HTMLFormElement)) throw new Error("Formulário não encontrado");
  fireEvent.submit(form);
}

function renderAuth() {
  const Component = Route.options.component;
  if (!Component) throw new Error("Componente de auth não encontrado");
  return render(<Component />);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("rota de acesso", () => {
  it("define título e descrição", () => {
    const head = Route.options.head?.({} as never);
    expect(head?.meta).toEqual(expect.arrayContaining([{ title: "Entrar — Estoca" }]));
  });

  it("rejeita e-mail inválido sem chamar o Supabase", async () => {
    renderAuth();

    fillAndSubmit("invalido", "senha123456");

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith("E-mail inválido"));
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
  });

  it("rejeita senha curta", async () => {
    renderAuth();

    fillAndSubmit("ana@teste.com", "curta");

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith("A senha precisa ter pelo menos 8 caracteres"),
    );
  });

  it("entra e navega para o painel", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: null });
    renderAuth();

    fillAndSubmit("ana@teste.com", "senha123456");

    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith({ to: "/painel" }));
  });

  it("exige confirmação de e-mail", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: { code: "email_not_confirmed" } });
    renderAuth();

    fillAndSubmit("ana@teste.com", "senha123456");

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith("Confirme seu e-mail antes de entrar."),
    );
  });

  it("mostra erro genérico de login", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials" } });
    renderAuth();

    fillAndSubmit("ana@teste.com", "senha123456");

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith("E-mail ou senha incorretos."),
    );
  });

  it("cadastra e navega quando há sessão", async () => {
    mocks.signUp.mockResolvedValue({ data: { session: {} }, error: null });
    renderAuth();

    fireEvent.click(screen.getByRole("button", { name: "Cadastre-se" }));
    fillAndSubmit("ana@teste.com", "senha123456");

    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith("Conta criada."));
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/painel" });
  });

  it("pede confirmação quando o cadastro não cria sessão", async () => {
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: null });
    renderAuth();

    fireEvent.click(screen.getByRole("button", { name: "Cadastre-se" }));
    fillAndSubmit("ana@teste.com", "senha123456");

    await waitFor(() =>
      expect(mocks.toastSuccess).toHaveBeenCalledWith(
        "Conta criada. Confirme pelo link enviado ao seu e-mail.",
      ),
    );
    expect(screen.getByText("Acesso ao sistema")).toBeInTheDocument();
  });

  it("traduz erros de cadastro conhecidos", async () => {
    mocks.signUp.mockResolvedValueOnce({
      data: null,
      error: { code: "weak_password", message: "" },
    });
    const { unmount } = renderAuth();

    fireEvent.click(screen.getByRole("button", { name: "Cadastre-se" }));
    fillAndSubmit("ana@teste.com", "senha123456");
    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith("Senha muito fraca ou comum. Escolha outra."),
    );
    unmount();

    mocks.signUp.mockResolvedValueOnce({
      data: null,
      error: { code: "user_already_exists", message: "existe" },
    });
    renderAuth();
    fireEvent.click(screen.getByRole("button", { name: "Cadastre-se" }));
    fillAndSubmit("ana@teste.com", "senha123456");
    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith("Este e-mail já está cadastrado."),
    );
  });

  it("usa a mensagem bruta em erros de cadastro desconhecidos e detecta senha fraca pela mensagem", async () => {
    mocks.signUp.mockResolvedValueOnce({
      data: null,
      error: { code: "outro", message: "Falha X" },
    });
    const first = renderAuth();
    fireEvent.click(screen.getByRole("button", { name: "Cadastre-se" }));
    fillAndSubmit("ana@teste.com", "senha123456");
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith("Falha X"));
    first.unmount();

    mocks.signUp.mockResolvedValueOnce({
      data: null,
      error: { code: "outro", message: "weak password" },
    });
    renderAuth();
    fireEvent.click(screen.getByRole("button", { name: "Cadastre-se" }));
    fillAndSubmit("ana@teste.com", "senha123456");
    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith("Senha muito fraca ou comum. Escolha outra."),
    );
  });

  it("mostra Aguarde enquanto a requisição está pendente", async () => {
    let resolveLogin: ((value: { error: null }) => void) | undefined;
    mocks.signInWithPassword.mockReturnValue(
      new Promise<{ error: null }>((resolve) => {
        resolveLogin = resolve;
      }),
    );
    renderAuth();

    fillAndSubmit("ana@teste.com", "senha123456");

    expect(await screen.findByRole("button", { name: "Aguarde..." })).toBeDisabled();
    resolveLogin?.({ error: null });
  });
});
