/** Signature de Yara (même dessin que design/signature/signature-yara.html et apps-script/Mail.js signature_). */
const SITE = "https://respire-ceramique.fr";

export const SIGNATURE_TEXTE = "-- \nYara\nCéramiques faites à la main, à Saint-Didier-au-Mont-d'Or\nrespire-ceramique.fr · Instagram @respire.ceramique";

export const SIGNATURE_HTML =
  '<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;font-family:Helvetica,Arial,sans-serif;margin-top:24px"><tr>' +
  '<td style="padding:0 16px 0 0;vertical-align:middle"><a href="' + SITE + '" style="text-decoration:none"><img src="' + SITE + '/assets/img/signature-logo.png" width="72" height="72" alt="Respire céramique" style="display:block;width:72px;height:72px;border:0"></a></td>' +
  '<td style="padding:0;vertical-align:middle">' +
  '<div style="font-size:15px;font-weight:bold;color:#2442ce;line-height:22px">Yara</div>' +
  '<div style="font-size:13px;color:#1d2346;line-height:22px">Céramiques faites à la main, à Saint-Didier-au-Mont-d\'Or</div>' +
  '<div style="font-size:13px;line-height:22px"><a href="' + SITE + '" style="color:#2442ce;text-decoration:none">respire-ceramique.fr</a>' +
  '<span style="color:#ffbed6;font-size:12px;line-height:22px">&nbsp;&nbsp;●&nbsp;&nbsp;</span>' +
  '<a href="https://www.instagram.com/respire.ceramique/" style="color:#2442ce;text-decoration:none"><img src="' + SITE + '/assets/img/signature-instagram.png" width="13" height="13" alt="Instagram" style="width:13px;height:13px;border:0;vertical-align:-2px">&nbsp;respire.ceramique</a></div>' +
  '</td></tr></table>';
