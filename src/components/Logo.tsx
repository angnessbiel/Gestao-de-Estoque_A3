/** Marca do Estoca: símbolo (caixa + prancheta) e nome, com o "E" no âmbar da logo. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2 font-semibold tracking-tight ${className}`}>
      <img src="/logo-icon.png" alt="" width={28} height={28} className="size-7 rounded-[6px]" />
      <span>
        <span className="text-brand">E</span>stoca
      </span>
    </span>
  );
}

/** Logo completa (símbolo + nome em fundo verde), para a tela de acesso. */
export function LogoFull({ className = "" }: { className?: string }) {
  return (
    <img src="/logo.png" alt="Estoca" width={96} height={96} className={`size-24 ${className}`} />
  );
}
