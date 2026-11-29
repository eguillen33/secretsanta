import { Translations } from './config';

// Neutral Latin American Spanish: "tú" for one person, "ustedes" (never "vosotros") for several.
// Started from upstream arcanis/secretsanta#51.
export const es: Translations = {
  language: {
    flag: "🇲🇽",
    name: "Español",
  },
  errors: {
    needMoreParticipants: "¡Se necesitan al menos 2 participantes!",
    invalidPairs: "No se pudieron generar parejas válidas con las reglas actuales. Revisa las reglas e inténtalo de nuevo.",
    multipleMustRules: "Hay más de una regla para forzar una pareja",
    conflictingRules: "Hay una regla que fuerza y otra que impide la misma pareja",
    emptyName: "Nombre vacío",
    duplicateName: "Nombre duplicado: {{name}}",
    invalidRuleFormat: "Formato de regla no válido: {{rule}}",
    unknownParticipant: "Participante desconocido en la regla: {{name}}",
    noValidReceivers: "No quedan destinatarios válidos para {{name}}",
    multipleGroups: "{{name}} solo puede estar en un grupo",
    groupTooLarge: "El grupo \"{{group}}\" tiene {{count}} de {{total}} participantes. Un grupo puede tener como máximo la mitad.",
    mustRuleInGroup: "No se puede forzar a {{name}} a regalarle a {{target}}: están en el mismo grupo",
    hashInName: "Los nombres no pueden contener \"#\": {{name}}",
    preventConflictsWithForce: "No se puede impedir y forzar a la vez la pareja de {{name}} y {{target}}: impedir una pareja funciona en ambos sentidos",
    groupNameEmpty: "Escribe un nombre para el grupo",
    groupNameDuplicate: "Ya existe un grupo con este nombre",
    groupNameInvalid: "Los nombres de grupo no pueden contener \"!\", \"=\" ni \"#\"",
    line: "Línea {{number}}"
  },
  home: {
    vanity: "Adaptado por Ed Guillen en el invierno de 2026 para la Navidad de Cervantes",
    profile: "Ed en GitHub",
    title: "Organizador de Amigo Secreto",
    explanation: [
      "¡Te damos la bienvenida! Esta herramienta te ayuda a organizar intercambios de regalos para las fiestas. Solo agrega a todos los participantes y asignaremos las parejas al azar según las reglas que definas.",
      "Recibirás un enlace único para cada participante, que tendrás que compartir tú (por correo, WhatsApp, Slack, etc.). [<exampleLink>Enlace de ejemplo</exampleLink>]",
      "¡Sin cuentas, sin correos, sin complicaciones, y todo alojado en <githubLink>GitHub Pages</githubLink> sin servidor!",
    ].map(line => `<p>${line}</p>`).join(''),
    exampleLink: "Enlace de ejemplo",
    howItWorks: {
      title: "Cómo funciona",
      participants: "Agrega a todas las personas que participan.",
      groups: "Opcional: crea grupos (por ejemplo, familias). Las personas del mismo grupo nunca se sortean entre sí.",
      rules: "Opcional: define reglas con el ícono del engranaje. <b>Impedir</b> mantiene separadas a dos personas (en ambos sentidos). <b>Forzar</b> hace que una persona le regale a otra.",
      generate: "Haz clic en <b>Generar parejas</b> y luego envía a cada persona su propio enlace.",
      links: "Cada enlace muestra solo a quién le toca regalar a esa persona.",
    },
  },
  pairing: {
    title: "Tu Amigo Secreto",
    assignment: "¡Hola, <name/>! Te toca hacerle un regalo a:",
    loading: "Cargando...",
    error: "No se pudo descifrar el mensaje. Es posible que el enlace no sea válido.",
    startYourOwn: "¡Organiza tu propio Amigo Secreto!"
  },
  participants: {
    title: "Participantes",
    generationWarning: "Importante: cualquier cambio en la lista de participantes o en la configuración requiere generar nuevas parejas. Los enlaces existentes no se modificarán.",
    addPerson: "Agregar persona",
    generatePairs: "Generar parejas",
    enterName: "Escribe el nombre del participante",
    editRules: "Editar reglas",
    removeParticipant: "Quitar participante",
    rulesCount_one: "{{count}} regla definida",
    rulesCount_other: "{{count}} reglas definidas",
    switchToFormView: "Cambiar a vista de formulario",
    switchToTextView: "Cambiar a vista de texto"
  },
  rules: {
    title: "Reglas para {{name}}",
    mustBePairedWith: "Debe regalarle a",
    mustNotBePairedWith: "No debe formar pareja con",
    selectParticipant: "Selecciona otro participante",
    removeRule: "Quitar regla",
    addMustRule: "Forzar una pareja",
    addMustNotRule: "Impedir una pareja",
    cancel: "Cancelar",
    saveRules: "Guardar reglas",
    hintLabel: 'Pista para el regalo',
    hintPlaceholder: 'Escribe una pista sobre qué le gustaría recibir (opcional)',
    groupLabel: 'Grupo',
    noGroup: 'Sin grupo',
    noGroupsYet: 'Crea grupos en la sección Grupos para elegir uno aquí.',
    groupHelp: 'Las personas del mismo grupo nunca se sortean entre sí.',
  },
  groups: {
    title: "Grupos",
    help: "Las personas del mismo grupo nunca se sortean entre sí. Asigna participantes a un grupo desde sus reglas (ícono del engranaje) o con \"#Grupo\" en la vista de texto.",
    empty: "Todavía no hay grupos.",
    newGroupPlaceholder: "Nombre del nuevo grupo, p. ej., Familia García",
    addGroup: "Agregar",
    renameGroup: "Cambiar el nombre del grupo {{name}}",
    deleteGroup: "Eliminar el grupo {{name}}",
    memberCount_one: "{{count}} integrante",
    memberCount_other: "{{count}} integrantes",
  },
  links: {
    title: "Enlaces para compartir",
    warningParticipantsChanged: "Atención: los participantes o las reglas cambiaron desde la última vez que se generaron estos enlaces.",
    resetAssignments: "Volver a generar parejas",
    shareInstructions: "Comparte cada enlace solo con la persona que hará ese regalo",
    exportCSV: "Exportar como CSV",
    copySecretLink: "Copiar enlace secreto",
    linkCopied: "¡Copiado al portapapeles!",
    copyManually: "Tu navegador bloqueó la copia. Selecciona el enlace de abajo y cópialo manualmente:",
    for: "para"
  },
  footer: {
    credits: "Basado en <repoLink>Secret Santa</repoLink> de Maël Nison (Licencia MIT)",
  },
  settings: {
    title: "Configuración",
    instructions: "Instrucciones adicionales",
    instructionsPlaceholder: "p. ej., presupuesto, fecha, lugar...",
    instructionsHelp: "Se mostrarán a todos los participantes en su página de asignación. Que sean breves: alargan los enlaces."
  },
};
