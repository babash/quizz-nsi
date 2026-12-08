// QuizzNSI : configuration (MIT, Babash - NSI Tani Malandi).
// Le mode « en classe » passe par les canaux temps réel (diffusion et présence) du projet Supabase
// partagé des applications du site, sans aucune table : la séance n'enregistre rien en ligne.
// La clé ci-dessous est la clé publique « publishable » du projet : elle est publique par conception
// (jamais de clé « secret » ou « service_role » ici).
// Pour ta copie : mets l'adresse et la clé publique de ton propre projet Supabase (offre gratuite),
// ou laisse SUPABASE_URL vide : la séance passe alors en mode démo (entre les onglets d'un même navigateur).
window.QUIZZ_CONFIG = {
  SUPABASE_URL: 'https://cukahpyqkljiddmimpyi.supabase.co',
  SUPABASE_KEY: 'sb_publishable_dYwCrwaqiDOm8knczJu3Kw_5InHwyPB',
  // Le compte commun du site Ressources NSI et SNT (T275) : l'élève entre avec son code (créé dans « Ma planque ») et vient
  // avec son avatar ; le même projet Supabase, par assets/compte-commun.js du site. QuizzNSI ne crée pas de compte et ne
  // change ni pseudo, ni avatar, ni crédits, ni hauts faits ; entrer son code ouvre une session, comme dans la planque (un
  // jeton et la date de visite en base). false : seulement l'entrée avec un pseudo, sans compte.
  COMPTE_COMMUN: true,
};
