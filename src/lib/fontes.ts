/**
 * Troca o `media="print"` do stylesheet de fontes por `all` assim que ele
 * carrega. Antes isso era feito por `onload="this.media='all'"` no index.html,
 * que e script inline e por isso era bloqueado por `script-src 'self'`.
 */
export function ativarFontes(doc: Document = document): void {
  const links = doc.querySelectorAll<HTMLLinkElement>("link[data-fontes]");
  links.forEach((link) => {
    link.media = "all";
  });
}
