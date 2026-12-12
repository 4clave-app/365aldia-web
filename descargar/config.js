/* 365aldia.com/descargar — EL ÚNICO INTERRUPTOR DE LA PÁGINA.
 *
 * publicada: false  -> «Muy pronto en Google Play y App Store», sin insignias y sin redirección.
 * publicada: true   -> Android va a Google Play, iPhone/iPad va a la App Store,
 *                      computadoras y otros sistemas ven las dos insignias.
 *
 * appStore: el ID de la App Store todavía NO se conoce. Mientras la dirección siga
 * siendo la de abajo (idPENDIENTE), la página trata la App Store como «muy pronto»
 * aunque publicada sea true: iPhone/iPad no se redirigen a ninguna parte.
 */
window.DESCARGAR_CONFIG = {
  publicada: false,
  googlePlay: 'https://play.google.com/store/apps/details?id=com.aldia365.app',
  appStore: 'https://apps.apple.com/app/idPENDIENTE'
};
