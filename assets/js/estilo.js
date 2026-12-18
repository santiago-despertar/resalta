// The plan's library: every action someone can add to their plan (from a haircut and mewing to a double jaw), and the
// drawings that show a style instead of naming it (nobody knows a "textured crop" by name, everybody knows it by sight).

// ---------- actions, by level. z: the zones it works on (the same zones the report's issues have), ef: how much it
// can really change them, forma: whether it changes the outline (only then does it move a measured proportion),
// costo: 0 free to 4 very high, t: when you see it / how long it lasts, rec: recovery
export const NIVELES = [
  ["basico", "Básico", "Hábitos y arreglo personal, en casa o con tu barbero."],
  ["no_inv", "Sin agujas", "Tratamientos en consultorio que no cortan ni inyectan."],
  ["min_inv", "Con aguja", "Rellenos, bótox y procedimientos pequeños. Duran meses."],
  ["cirugia", "Cirugía", "Cambios permanentes en quirófano."],
];
export const EF = { alto: ["Alta", 1], medio: ["Media", 0.6], bajo: ["Baja", 0.3], limitada: ["Evidencia limitada", 0.12] };
export const COSTO = ["Gratis", "$", "$$", "$$$", "$$$$"];

export const CATALOGO = [
  // básico
  { id: "c_corte", n: "Un corte que le va a tu cara", nivel: "basico", z: ["cabello", "tercios"], ef: "medio", forma: true, costo: 1, t: "Desde el primer corte", que: "El volumen y el largo correctos equilibran la forma de tu cara.", como: "El cabello cambia el contorno de arriba de la cara: más volumen arriba alarga, lados cortos afinan.", ojo: "Lleva la foto de tu estilo al barbero. Retócalo cada 3 a 5 semanas." },
  { id: "c_peinado", n: "Peinarte con producto", nivel: "basico", z: ["cabello"], ef: "bajo", forma: true, costo: 1, t: "Desde hoy", que: "Secadora y un producto mate le dan forma al corte todos los días.", como: "La forma que le das al peinar es tan importante como el corte.", ojo: "Una cantidad del tamaño de una moneda basta." },
  { id: "c_barba", n: "Arreglo de barba", nivel: "basico", z: ["barba", "mandibula", "menton", "cuello"], ef: "medio", forma: true, costo: 1, t: "Desde hoy", sexo: "h", que: "Una barba corta y bien delineada marca la mandíbula y el mentón.", como: "La línea del cuello y de las mejillas dibuja una mandíbula más definida.", ojo: "Delinea el cuello a dos dedos arriba de la manzana de Adán." },
  { id: "c_maquillaje", n: "Contorno con maquillaje", nivel: "basico", z: ["pomulos", "mandibula", "nariz", "ojos", "labios"], ef: "medio", forma: false, costo: 1, t: "Desde hoy", sexo: "m", que: "Luz y sombra en los lugares correctos para tu cara.", como: "El contorno oscurece lo que quieres afinar y el iluminador resalta pómulos y centro de la cara.", ojo: "Difumina bien: el contorno se nota cuando tiene bordes." },
  { id: "c_cejas", n: "Diseño de cejas", nivel: "basico", z: ["cejas", "ojos"], ef: "alto", forma: true, costo: 1, t: "3 a 6 semanas", que: "Limpiar y dar forma a las cejas cambia la mirada.", como: "La forma y la altura de las cejas cambian cómo se ven tus ojos y tu tercio superior.", ojo: "Quita solo los vellos sueltos; no las adelgaces de más." },
  { id: "c_piel", n: "Rutina de piel", nivel: "basico", z: ["piel"], ef: "medio", forma: false, costo: 2, t: "4 a 8 semanas", que: "Limpiador, hidratante y protector solar todos los días.", como: "Una piel pareja y sin brillo hace que todo lo demás se vea mejor.", ojo: "Agrega un producto nuevo a la vez para saber qué te funciona." },
  { id: "c_spf", n: "Protector solar diario", nivel: "basico", z: ["piel"], ef: "medio", forma: false, costo: 1, t: "Meses", que: "El sol causa la mayoría de las manchas y arrugas.", como: "Protegerte evita manchas y ayuda a que la piel envejezca más lento.", ojo: "FPS 30 o más, y reaplícalo si estás al sol." },
  { id: "c_grasa", n: "Bajar grasa corporal", nivel: "basico", z: ["grasa", "cuello", "mandibula"], ef: "medio", forma: true, costo: 0, t: "2 a 6 meses", que: "Con menos grasa se marcan la mandíbula, los pómulos y el cuello.", como: "La cara es de los primeros lugares donde se nota bajar de peso.", ojo: "Despacio: medio kilo a la semana. Si tienes alguna condición, consúltalo con tu médico." },
  { id: "c_sodio", n: "Menos sodio y alcohol, más agua", nivel: "basico", z: ["grasa", "ojos"], ef: "bajo", forma: true, costo: 0, t: "Días", que: "Menos hinchazón en la cara y bajo los ojos.", como: "El sodio y el alcohol hacen que retengas líquido, sobre todo en la cara.", ojo: "Se nota más en las mañanas." },
  { id: "c_sueno", n: "Dormir 7 a 8 horas", nivel: "basico", z: ["ojos", "piel"], ef: "bajo", forma: false, costo: 0, t: "Días", que: "Menos ojeras y una piel con mejor color.", como: "Dormir poco marca las ojeras y apaga la piel.", ojo: "Dormir boca arriba también ayuda a la hinchazón." },
  { id: "c_postura", n: "Corregir la postura del cuello", nivel: "basico", z: ["postura", "cuello"], ef: "medio", forma: true, costo: 0, t: "4 a 8 semanas", que: "La cabeza hacia adelante esconde la mandíbula y marca papada.", como: "Con la cabeza alineada sobre los hombros, el ángulo del cuello se ve más definido.", ojo: "Ejercicios de retracción de barbilla, unos minutos al día." },
  { id: "c_mewing", n: "Mewing (postura de la lengua)", nivel: "basico", z: ["cuello", "mandibula", "menton", "postura"], ef: "limitada", forma: true, costo: 0, t: "Meses", que: "Llevar la lengua al paladar para que la línea bajo el mentón se vea más definida.", como: "Con la lengua completa contra el paladar, el piso de la boca se levanta y el cuello se ve más definido. No cambia los huesos en adultos.", ojo: "No hay estudios que muestren cambios en los huesos de adultos. Úsalo como hábito de postura, no como sustituto de un tratamiento." },
  { id: "c_patillas", n: "Patillas y contorno del cabello", nivel: "basico", z: ["barba", "cabello", "mandibula"], ef: "bajo", forma: true, costo: 0, t: "Desde hoy", sexo: "h", que: "Patillas cortas y limpias afinan la cara.", como: "El contorno de las patillas cambia cómo se ve el ancho de la cara.", ojo: "Pídelo en el mismo corte." },
  { id: "c_lentes", n: "Lentes que te favorecen", nivel: "basico", z: ["ojos", "cejas"], ef: "bajo", forma: false, costo: 2, t: "Desde hoy", que: "La forma correcta equilibra tu cara.", como: "El marco agrega líneas: contrarresta la forma de tu cara en lugar de repetirla.", ojo: "Mira tu estilo de lentes arriba en Tu look." },
  { id: "c_labios", n: "Labios hidratados", nivel: "basico", hidrata: true, z: ["labios"], ef: "bajo", forma: false, costo: 1, t: "Días", que: "Bálsamo con protector solar todos los días.", como: "Unos labios hidratados se ven más llenos y con mejor color.", ojo: "Exfolia suave una vez por semana." },
  { id: "c_masaje", n: "Masaje de drenaje facial", nivel: "basico", z: ["grasa", "ojos"], ef: "limitada", forma: true, costo: 0, t: "Minutos", que: "Baja un poco la hinchazón en las mañanas.", como: "Mueve el líquido retenido hacia el cuello. El efecto dura horas.", ojo: "No cambia la grasa ni el hueso." },
  { id: "c_cuello_gym", n: "Entrenar cuello y espalda alta", nivel: "basico", z: ["cuello", "postura"], ef: "bajo", forma: true, costo: 0, t: "2 a 4 meses", sexo: "h", que: "Un cuello y trapecios más fuertes hacen ver la cara más proporcionada.", como: "El cuello más grueso enmarca la mandíbula y mejora la postura.", ojo: "Empieza con poco peso; el cuello se lastima fácil." },
  { id: "c_retinol", n: "Retinol de venta libre", nivel: "basico", z: ["piel"], ef: "medio", forma: false, costo: 1, t: "8 a 12 semanas", que: "Mejora textura, poros y líneas finas.", como: "Acelera la renovación de la piel y estimula colágeno.", ojo: "Empieza 2 o 3 noches por semana y usa protector solar de día. No en embarazo." },
  { id: "c_fumar", n: "Dejar de fumar", nivel: "basico", z: ["piel", "dientes"], ef: "medio", forma: false, costo: 0, t: "Semanas a meses", que: "Mejor color de piel, menos arrugas y dientes más claros.", como: "El tabaco reduce el oxígeno de la piel y la mancha.", ojo: "Tu médico te puede ayudar con el plan para dejarlo." },
  { id: "c_dientes", n: "Limpieza dental cada 6 meses", nivel: "basico", z: ["dientes"], ef: "bajo", forma: false, costo: 1, t: "Desde la primera", que: "Dientes más limpios y encías sanas.", como: "Quita sarro y manchas superficiales.", ojo: "Hilo dental diario ayuda a que dure." },
  { id: "c_autobronceador", n: "Autobronceador ligero", nivel: "basico", z: ["piel"], ef: "bajo", forma: false, costo: 1, t: "Horas", que: "Un tono más parejo sin exponerte al sol.", como: "Tiñe la capa de arriba de la piel por unos días.", ojo: "Un tono más que el tuyo; más se nota." },
  { id: "c_guasha", n: "Gua sha o rodillo facial", nivel: "basico", z: ["grasa", "ojos"], ef: "limitada", forma: true, costo: 1, t: "Minutos", que: "Baja un poco la hinchazón de la mañana.", como: "Mueve el líquido retenido; no cambia la grasa ni el hueso.", ojo: "El efecto dura horas." },
  { id: "c_chicle", n: "Masticar chicle firme", nivel: "basico", z: ["mandibula"], ef: "limitada", forma: true, costo: 1, t: "Meses", sexo: "h", que: "Puede marcar un poco el músculo de la mandíbula.", como: "Trabaja el masetero, que se ve en el ángulo de la mandíbula.", ojo: "Si te duele la mandíbula o te truena al abrir la boca, no lo hagas." },
  { id: "c_caida", n: "Protocolo contra la caída del cabello", nivel: "basico", z: ["cabello", "tercios"], ef: "alto", forma: true, costo: 2, t: "3 a 6 meses", trig: "caida", que: "Minoxidil al 5% en el cuero cabelludo y champú con ketoconazol, los dos de venta libre.", como: "El minoxidil alarga la fase de crecimiento del cabello y el ketoconazol baja la inflamación del cuero cabelludo. Funciona mejor entre más pronto empieces.", ojo: "Los primeros 2 meses puede caerse un poco más: es normal. Si la línea sigue subiendo, un dermatólogo puede valorar finasterida, que es con receta." },
  { id: "c_minox_barba", n: "Minoxidil para la barba", nivel: "basico", z: ["barba", "mandibula", "menton"], ef: "medio", forma: true, costo: 1, t: "3 a 6 meses", trig: "barba", sexo: "h", que: "Minoxidil al 5% en las zonas ralas de la barba, dos veces al día, de venta libre.", como: "Convierte el vello delgado de las mejillas y la mandíbula en vello más grueso y oscuro. Con un derma roller de 0.5 mm una vez por semana suele funcionar mejor.", ojo: "Puede irritar o resecar la piel; aplícalo con la piel seca. Si a los 6 meses no ves cambio, la opción que queda es el injerto de barba." },
  // sin agujas
  { id: "c_laser", n: "Láser o luz pulsada para manchas", nivel: "no_inv", z: ["piel"], ef: "alto", forma: false, costo: 2, t: "2 a 4 sesiones", rec: "1 a 3 días de rojez", que: "Quita manchas y empareja el tono.", como: "La luz rompe el pigmento de las manchas y el cuerpo lo elimina.", ojo: "Evita el sol antes y después." },
  { id: "c_peeling", n: "Peeling químico", nivel: "no_inv", z: ["piel"], ef: "medio", forma: false, costo: 2, t: "3 a 6 sesiones", rec: "3 a 7 días de descamación", que: "Mejora textura, marcas de acné y poros.", como: "Un ácido retira las capas de arriba de la piel para que salga piel nueva.", ojo: "Que lo haga un dermatólogo." },
  { id: "c_rf", n: "Radiofrecuencia o HIFU", nivel: "no_inv", z: ["cuello", "mandibula", "piel"], ef: "bajo", forma: true, costo: 3, t: "2 a 3 meses", rec: "Ninguna", que: "Tensa un poco la piel del cuello y el contorno.", como: "El calor estimula colágeno nuevo y la piel se contrae.", ojo: "El efecto es sutil y dura alrededor de un año." },
  { id: "c_blanq", n: "Blanqueamiento dental", nivel: "no_inv", z: ["dientes"], ef: "medio", forma: false, costo: 2, t: "1 a 3 sesiones", rec: "Sensibilidad unos días", que: "Una sonrisa más clara.", como: "Un gel aclara el color de los dientes.", ojo: "Hazlo con tu dentista." },
  { id: "c_orto", n: "Ortodoncia o alineadores", nivel: "no_inv", z: ["dientes", "labios"], ef: "medio", forma: true, costo: 4, t: "6 a 24 meses", rec: "Molestias al inicio", que: "Dientes alineados y labios mejor apoyados.", como: "Mover los dientes cambia cómo se apoyan los labios y la sonrisa.", ojo: "Lo decide un ortodoncista." },
  // con aguja
  { id: "c_microneedling", n: "Microagujas (microneedling)", nivel: "min_inv", z: ["piel"], ef: "medio", forma: false, costo: 2, t: "3 a 6 sesiones", rec: "1 a 2 días de rojez", que: "Mejora cicatrices de acné y textura.", como: "Micro heridas controladas hacen que la piel produzca colágeno.", ojo: "No con acné activo." },
  { id: "c_rel_menton", n: "Relleno de mentón", nivel: "min_inv", z: ["menton", "tercios"], ef: "alto", forma: true, costo: 2, t: "Inmediato · dura 12 a 18 meses", rec: "1 a 3 días", sim: "Relleno de mentón", que: "Proyecta o alarga el mentón sin cirugía.", como: "Ácido hialurónico en el hueso del mentón para darle forma.", ojo: "Se puede disolver si no te gusta." },
  { id: "c_rel_mand", n: "Relleno de mandíbula", nivel: "min_inv", z: ["mandibula"], ef: "alto", forma: true, costo: 3, t: "Inmediato · dura 12 a 18 meses", rec: "1 a 3 días", sim: "Relleno de mandíbula", que: "Marca el ángulo y la línea de la mandíbula.", como: "Ácido hialurónico denso sobre el ángulo y el borde de la mandíbula.", ojo: "Necesita varias jeringas para que se note." },
  { id: "c_rel_labios", n: "Relleno de labios", nivel: "min_inv", z: ["labios"], ef: "alto", forma: true, costo: 2, t: "Inmediato · dura 6 a 12 meses", rec: "2 a 4 días de hinchazón", sim: "Relleno de labios", que: "Más volumen y mejor proporción entre los labios.", como: "Ácido hialurónico en el borde y el cuerpo del labio.", ojo: "Poco a poco: menos se ve más natural." },
  { id: "c_rel_pom", n: "Relleno de pómulos", nivel: "min_inv", z: ["pomulos"], ef: "alto", forma: true, costo: 3, t: "Inmediato · dura 12 a 18 meses", rec: "1 a 3 días", sim: "Relleno de pómulos", que: "Pómulos más altos y marcados.", como: "Ácido hialurónico sobre el hueso del pómulo.", ojo: "También levanta un poco el tercio medio." },
  { id: "c_rel_ojeras", n: "Relleno de ojeras", nivel: "min_inv", z: ["ojos"], ef: "medio", forma: false, costo: 2, t: "Inmediato · dura 9 a 12 meses", rec: "Moretones posibles", sim: "Relleno de ojeras", que: "Menos hundimiento y sombra bajo los ojos.", como: "Una pequeña cantidad de relleno suave en el surco de la ojera.", ojo: "Zona delicada: busca a alguien con experiencia." },
  { id: "c_rinomod", n: "Rinomodelación", nivel: "min_inv", z: ["nariz"], ef: "medio", forma: true, costo: 2, t: "Inmediato · dura 12 meses", rec: "Ninguna", sim: "Rinomodelación", que: "Endereza el perfil de la nariz sin cirugía.", como: "Relleno arriba y abajo de la giba para que el dorso se vea recto.", ojo: "No reduce la nariz; solo la empareja." },
  { id: "c_btx_mas", n: "Bótox de maseteros", nivel: "min_inv", z: ["mandibula"], ef: "medio", forma: true, costo: 2, t: "4 a 8 semanas · dura 4 a 6 meses", rec: "Ninguna", sim: "Bótox de maseteros", que: "Afina la parte de abajo de una cara ancha.", como: "Relaja el músculo de masticar y se hace más delgado.", ojo: "Si buscas una mandíbula más marcada, esto hace lo contrario." },
  { id: "c_btx_ceja", n: "Bótox para levantar cejas", nivel: "min_inv", z: ["cejas", "ojos"], ef: "bajo", forma: true, costo: 2, t: "2 semanas · dura 3 a 4 meses", rec: "Ninguna", sim: "Bótox para levantar cejas", que: "Levanta un poco la cola de la ceja.", como: "Relaja el músculo que jala la ceja hacia abajo.", ojo: "El cambio es de pocos milímetros." },
  { id: "c_enzimas", n: "Enzimas para papada", nivel: "min_inv", z: ["cuello", "grasa"], ef: "medio", forma: true, costo: 2, t: "2 a 4 sesiones", rec: "Hinchazón de días", sim: "Enzimas o Kybella", que: "Reduce grasa bajo el mentón.", como: "Una sustancia disuelve las células de grasa de la papada.", ojo: "Funciona con poca grasa; con más, la lipo es más efectiva." },
  { id: "c_lipo_papada", n: "Lipo de papada", nivel: "min_inv", z: ["cuello", "grasa", "mandibula"], ef: "alto", forma: true, costo: 3, t: "1 a 3 meses", rec: "1 semana", sim: "Lipo de papada", que: "Define el cuello y la línea de la mandíbula.", como: "Una cánula fina saca la grasa de bajo el mentón.", ojo: "No sirve si lo que sobra es piel." },
  { id: "c_hilos", n: "Hilos tensores", nivel: "min_inv", z: ["cuello", "mandibula", "cejas"], ef: "bajo", forma: true, costo: 3, t: "Inmediato · dura 12 a 18 meses", rec: "Unos días", sim: "Hilos tensores", que: "Levanta un poco el contorno.", como: "Hilos que se absorben levantan la piel y estimulan colágeno.", ojo: "El efecto es moderado." },
  { id: "c_microblading", n: "Microblading de cejas", nivel: "min_inv", z: ["cejas"], ef: "medio", forma: true, costo: 2, t: "Dura 12 a 24 meses", rec: "1 a 2 semanas", que: "Cejas más llenas y con forma.", como: "Trazos finos de pigmento que imitan vellos.", ojo: "Elige un diseño natural; es semipermanente." },
  { id: "c_glp1", n: "GLP-1 con tu médico", nivel: "min_inv", z: ["grasa", "cuello", "mandibula", "pomulos"], ef: "alto", forma: true, costo: 3, t: "3 a 6 meses", rec: "Ninguna", trig: "grasa", que: "Semaglutida o tirzepatida para bajar la grasa que esconde tu estructura, con receta y seguimiento médico.", como: "Es una inyección semanal que baja el apetito. Al bajar de peso, la cara es de lo primero que se afina: se marcan la mandíbula, los pómulos y el cuello.", ojo: "Es con receta: solo con un médico que valore si es para ti y te dé seguimiento. No la uses por tu cuenta." },
  // cirugía
  { id: "c_rino", n: "Rinoplastia", nivel: "cirugia", z: ["nariz"], ef: "alto", forma: true, costo: 4, t: "Resultado final a los 12 meses", rec: "1 a 2 semanas", sim: "Rinoplastia", que: "Cambia la forma, el tamaño y la punta de la nariz.", como: "Se remodelan el hueso y el cartílago de la nariz.", ojo: "La hinchazón tarda meses en irse." },
  { id: "c_genio", n: "Genioplastia", nivel: "cirugia", z: ["menton", "tercios"], ef: "alto", forma: true, costo: 4, t: "3 a 6 meses", rec: "2 a 4 semanas", sim: "Genioplastia", que: "Mueve el hueso del mentón hacia adelante, arriba o abajo.", como: "Se corta y se reposiciona el hueso del mentón.", ojo: "Más control que un implante para cambios grandes." },
  { id: "c_imp_menton", n: "Implante de mentón", nivel: "cirugia", z: ["menton"], ef: "alto", forma: true, costo: 3, t: "3 meses", rec: "1 a 2 semanas", sim: "Implante de mentón", que: "Proyecta el mentón con un implante.", como: "Un implante sobre el hueso del mentón.", ojo: "Sirve para proyectar; no para alargar." },
  { id: "c_imp_mand", n: "Implantes de mandíbula", nivel: "cirugia", z: ["mandibula"], ef: "alto", forma: true, costo: 4, t: "3 a 6 meses", rec: "2 a 3 semanas", sim: "Implantes de mandíbula", que: "Mandíbula más ancha y marcada.", como: "Implantes sobre el ángulo y el borde de la mandíbula.", ojo: "Hechos a la medida dan mejores resultados." },
  { id: "c_bich", n: "Bichectomía", nivel: "cirugia", z: ["pomulos", "grasa"], ef: "medio", forma: true, costo: 2, t: "3 a 6 meses", rec: "1 semana", sim: "Bichectomía", que: "Afina las mejillas.", como: "Se quitan las bolsas de grasa dentro de las mejillas.", ojo: "Con los años la cara pierde grasa sola; piénsalo si tu cara ya es delgada." },
  { id: "c_canto", n: "Cantoplastia", nivel: "cirugia", z: ["ojos"], ef: "medio", forma: true, costo: 3, t: "3 meses", rec: "1 a 2 semanas", sim: "Cantoplastia", que: "Cambia la inclinación de la esquina de los ojos.", como: "Se reposiciona el tendón de la esquina externa del ojo.", ojo: "Cirugía delicada: busca un oculoplástico." },
  { id: "c_blefaro", n: "Blefaroplastia", nivel: "cirugia", z: ["ojos"], ef: "medio", forma: true, costo: 3, t: "2 a 3 meses", rec: "1 a 2 semanas", que: "Quita exceso de piel o bolsas de los párpados.", como: "Se retira piel o grasa del párpado superior o inferior.", ojo: "Sirve cuando hay exceso; no cambia la forma del ojo." },
  { id: "c_lift_ceja", n: "Lifting de cejas", nivel: "cirugia", z: ["cejas", "ojos"], ef: "medio", forma: true, costo: 4, t: "3 meses", rec: "2 semanas", sim: "Lifting de cejas", que: "Sube la posición de las cejas.", como: "Se levanta la frente o la cola de la ceja y se fija más arriba.", ojo: "Muy alto se ve sorprendido." },
  { id: "c_liplift", n: "Lip lift", nivel: "cirugia", z: ["labios", "tercios"], ef: "alto", forma: true, costo: 3, t: "3 meses", rec: "1 a 2 semanas", sim: "Lip lift", que: "Acorta el espacio entre la nariz y el labio.", como: "Se retira una franja de piel bajo la nariz.", ojo: "Deja una cicatriz fina bajo la nariz." },
  { id: "c_oto", n: "Otoplastia", nivel: "cirugia", z: ["orejas"], ef: "alto", forma: true, costo: 3, t: "1 a 3 meses", rec: "1 a 2 semanas", sim: "Otoplastia", que: "Pega las orejas a la cabeza.", como: "Se remodela el cartílago de la oreja.", ojo: "Resultado permanente." },
  { id: "c_imp_pom", n: "Implantes de pómulo", nivel: "cirugia", z: ["pomulos"], ef: "alto", forma: true, costo: 4, t: "3 a 6 meses", rec: "2 semanas", sim: "Implantes de pómulo", que: "Pómulos más proyectados, de forma permanente.", como: "Implantes sobre el hueso del pómulo por dentro de la boca.", ojo: "Alternativa permanente al relleno." },
  { id: "c_red_pom", n: "Reducción de pómulos", nivel: "cirugia", z: ["pomulos"], ef: "alto", forma: true, costo: 4, t: "3 a 6 meses", rec: "2 a 4 semanas", sim: "Reducción de pómulos", que: "Afina pómulos muy anchos.", como: "Se recorta o se reposiciona el hueso del pómulo.", ojo: "Cirugía mayor." },
  { id: "c_bimax", n: "Doble mandíbula (Bimax)", nivel: "cirugia", z: ["mandibula", "menton", "labios", "tercios"], ef: "alto", forma: true, costo: 4, t: "6 a 12 meses", rec: "4 a 6 semanas", sim: "Doble mandíbula (Bimax)", que: "Mueve los dos maxilares para cambiar todo el perfil.", como: "Se cortan y se reposicionan el maxilar y la mandíbula, junto con tu ortodoncista.", ojo: "Es la cirugía con más impacto en el perfil y la más grande. Necesita ortodoncia antes y después." },
  { id: "c_bsso", n: "Avance mandibular", nivel: "cirugia", z: ["mandibula", "menton", "cuello"], ef: "alto", forma: true, costo: 4, t: "6 meses", rec: "3 a 4 semanas", sim: "BSSO (avance o retroceso mandibular)", que: "Adelanta la mandíbula completa.", como: "Se corta la mandíbula a los lados y se adelanta.", ojo: "Va con ortodoncia." },
  { id: "c_lifting", n: "Lifting facial", nivel: "cirugia", z: ["cuello", "mandibula", "piel"], ef: "alto", forma: true, costo: 4, t: "3 a 6 meses", rec: "2 a 3 semanas", sim: "Lifting de cuello", que: "Tensa la piel de la cara y el cuello.", como: "Se reposicionan los tejidos y se quita piel sobrante.", ojo: "Para piel caída, normalmente después de los 40." },
  { id: "c_injerto", n: "Injerto de cabello", nivel: "cirugia", z: ["cabello", "tercios"], ef: "alto", forma: true, costo: 4, t: "9 a 12 meses", rec: "1 a 2 semanas", que: "Baja la línea del cabello o rellena entradas.", como: "Se mueven folículos de la nuca a donde falta cabello.", ojo: "Necesitas suficiente cabello en la nuca." },
  { id: "c_injerto_barba", n: "Injerto de barba", nivel: "cirugia", z: ["barba", "mandibula"], ef: "medio", forma: true, costo: 4, t: "9 a 12 meses", rec: "1 semana", sexo: "h", que: "Rellena zonas sin barba.", como: "Se mueven folículos de la nuca a la cara.", ojo: "Resultado permanente." },
];

// ---------- the drawings. A neutral head, and the hair, beard, brows and frames on top.
const CARA = `<path class="ilu-p" d="M60 28c-17 0-29 14-29 38 0 25 13 44 29 44s29-19 29-44c0-24-12-38-29-38z"/><path class="ilu-p" d="M31 70c-5-1-7 3-6 8 1 5 4 8 7 8M89 70c5-1 7 3 6 8-1 5-4 8-7 8"/><path class="ilu-l" d="M48 120c0-6 3-10 6-12M72 120c0-6-3-10-6-12"/><path class="ilu-f" d="M47 66h9M64 66h9M57 82c1 3 5 3 6 0M52 94c5 3 11 3 16 0"/>`;
const PELO = {
  rapado: `<path class="ilu-h ilu-h2" d="M31 66c-1-23 12-38 29-38s30 15 29 38c-3-12-9-20-29-21-20 1-26 9-29 21z"/>`,
  crop: `<path class="ilu-h" d="M31 64c-3-26 12-42 29-42s32 16 29 42c-2-6-4-9-6-10l-2-6-4 3-3-4-4 3-3-4-4 3-3-3-4 3-3-4-3 4-4-3-2 6c-3 1-5 4-6 10z"/>`,
  copete: `<path class="ilu-h" d="M31 64c-2-16 2-26 8-31 1-14 13-25 30-23 11 1 18 7 18 14 3 7 4 18 2 40-3-9-7-15-13-17-8-2-14 0-22-2-10 0-18 7-23 19z"/>`,
  raya: `<path class="ilu-h" d="M31 66c-3-24 10-42 29-42 21 0 32 17 29 42-2-8-5-14-8-17-10-1-22-2-32-8 0 4-3 8-6 9-5 3-10 9-12 16z"/><path class="ilu-pa" d="M48 29c1 4 1 8 1 11"/>`,
  atras: `<path class="ilu-h" d="M31 64c-2-25 12-40 29-40s31 15 29 40c-3-10-8-16-14-18-9-2-21-2-30 0-6 2-11 8-14 18z"/><path class="ilu-pa" d="M48 30c4 5 8 9 12 13M60 28c4 5 7 10 9 15"/>`,
  cortinas: `<path class="ilu-h" d="M31 70c-4-28 10-46 29-46s33 18 29 46c-3-11-8-18-14-22-6 1-11-2-15-8-4 6-9 9-15 8-6 4-11 11-14 22z"/>`,
  rizos: `<path class="ilu-h" d="M32 64c-6-6-4-14 1-18-2-8 4-15 11-15 3-7 12-10 17-6 6-4 15-1 17 6 7 0 12 7 10 14 5 4 6 12 1 19-3-8-8-14-14-16-9-2-19-2-29 0-6 2-11 8-14 16z"/>`,
  largo: `<path class="ilu-h" d="M28 106c-6-28-6-48 2-62 6-12 18-20 30-20s24 8 30 20c8 14 8 34 2 62-3-12-4-24-4-38-2-12-8-18-14-20-9 2-19 2-28 0-6 2-12 8-14 20 0 14-1 26-4 38z"/>`,
  bob: `<path class="ilu-h" d="M27 94c-4-26-1-46 9-58 7-8 15-12 24-12s17 4 24 12c10 12 13 32 9 58-5-2-8-8-9-18 0-14-4-24-12-28-8 3-16 3-24 0-8 4-12 14-12 28-1 10-4 16-9 18z"/>`,
};
const BARBA = {
  limpio: "",
  sombra: `<path class="ilu-s" d="M33 80c2 18 13 30 27 30s25-12 27-30c-3 6-6 10-10 12-5 2-11 3-17 3s-12-1-17-3c-4-2-7-6-10-12z"/>`,
  corta: `<path class="ilu-b" d="M32 78c1 20 12 33 28 33s27-13 28-33c-2 8-6 12-12 13-3-6-9-8-16-8s-13 2-16 8c-6-1-10-5-12-13zm20 15c5 3 11 3 16 0-3 5-13 5-16 0z"/>`,
  completa: `<path class="ilu-b" d="M31 76c-1 26 12 42 29 42s30-16 29-42c-3 9-6 14-12 16-3-7-9-9-17-9s-14 2-17 9c-6-2-9-7-12-16zm21 17c5 3 11 3 16 0-3 6-13 6-16 0z"/>`,
  candado: `<path class="ilu-b" d="M49 88c3-3 7-4 11-4s8 1 11 4c1 4 0 7-2 9l-2 10c-2 3-5 4-7 4s-5-1-7-4l-2-10c-2-2-3-5-2-9zm3 5c5 3 11 3 16 0-3 5-13 5-16 0z"/>`,
  bigote: `<path class="ilu-b" d="M48 89c4-4 8-4 12-2 4-2 8-2 12 2-4 1-8 2-12 1-4 1-8 0-12-1z"/>`,
};
const CEJAS = {
  recta: `<path class="ilu-c" d="M14 40h34l2 6H16zM70 40h34l-2 6H72z"/>`,
  arco: `<path class="ilu-c" d="M12 46c8-8 22-10 38-4l-1 5c-14-4-26-3-35 3zM108 46c-8-8-22-10-38-4l1 5c14-4 26-3 35 3z"/>`,
  alto: `<path class="ilu-c" d="M12 48c6-12 18-16 30-12l8 8-3 3-7-6c-10-3-20 0-25 9zM108 48c-6-12-18-16-30-12l-8 8 3 3 7-6c10-3 20 0 25 9z"/>`,
};
const LENTES = {
  rectangular: `<rect class="ilu-m" x="10" y="30" width="40" height="24" rx="4"/><rect class="ilu-m" x="70" y="30" width="40" height="24" rx="4"/>`,
  cuadrado: `<rect class="ilu-m ilu-m2" x="10" y="26" width="40" height="32" rx="5"/><rect class="ilu-m ilu-m2" x="70" y="26" width="40" height="32" rx="5"/>`,
  redondo: `<circle class="ilu-m" cx="30" cy="42" r="17"/><circle class="ilu-m" cx="90" cy="42" r="17"/>`,
  ovalado: `<ellipse class="ilu-m" cx="30" cy="42" rx="20" ry="14"/><ellipse class="ilu-m" cx="90" cy="42" rx="20" ry="14"/>`,
  aviador: `<path class="ilu-m" d="M10 32c10-4 30-4 40 0 0 12-6 26-20 26S10 44 10 32zM70 32c10-4 30-4 40 0 0 12-6 26-20 26S70 44 70 32z"/><path class="ilu-m" d="M50 30c6-3 14-3 20 0"/>`,
  browline: `<path class="ilu-m ilu-m2" d="M8 32c6-4 36-4 44 0v4H8z"/><path class="ilu-m" d="M10 36c0 12 8 20 20 20s20-8 20-20M70 36c0 12 8 20 20 20s20-8 20-20"/><path class="ilu-m ilu-m2" d="M68 32c8-4 38-4 44 0v4H68z"/>`,
  gato: `<path class="ilu-m ilu-m2" d="M6 28c14 0 34 0 44 6-2 14-10 22-22 22-10 0-18-8-20-18zM114 28c-14 0-34 0-44 6 2 14 10 22 22 22 10 0 18-8 20-18z"/>`,
};
const PUENTE = `<path class="ilu-m" d="M50 38c4-4 16-4 20 0"/><path class="ilu-m ilu-t" d="M10 36L2 34M110 36l8-2"/>`;
const NOMBRE = {
  rapado: "Rapado parejo", crop: "Corto con textura y flequillo", copete: "Lados cortos, volumen arriba", raya: "Raya al lado, clásico",
  atras: "Peinado hacia atrás", cortinas: "Raya en medio, cortinas", rizos: "Rizos arriba, lados cortos", largo: "Largo con capas", bob: "A la altura de la mandíbula",
  limpio: "Afeitado", sombra: "Barba de 3 a 5 días", corta: "Barba corta y pareja", completa: "Barba completa", candado: "Candado", bigote: "Bigote",
  recta: "Rectas", arco: "Arco suave", alto: "Arco marcado",
  rectangular: "Rectangulares", cuadrado: "Cuadrados y gruesos", redondo: "Redondos", ovalado: "Ovalados", aviador: "Aviador", browline: "Marco grueso arriba", gato: "Ojo de gato",
};
// how to style each haircut every day
const PEINAR = {
  crop: ["Sécalo con secadora hacia adelante.", "Una pasta mate del tamaño de una moneda, con los dedos para separar mechones.", "Retócalo cada 3 a 4 semanas."],
  copete: ["Sécalo hacia arriba y atrás con secadora: es lo que le da altura.", "Cera o pomada mate, del frente hacia atrás.", "Lados cada 3 semanas; arriba cada 6."],
  raya: ["Marca la raya con el peine con el cabello húmedo.", "Crema o pomada ligera para que se quede en su lugar.", "Retócalo cada 4 a 5 semanas."],
  atras: ["Con el cabello húmedo, peina hacia atrás con los dedos.", "Pomada con algo de brillo si te gusta pulido, mate si no.", "Arriba necesitas de 8 a 12 cm."],
  cortinas: ["Sécalo con la raya en medio, hacia los lados.", "Un spray de sal de mar le da movimiento.", "Despunta cada 6 a 8 semanas."],
  rizos: ["No lo cepilles en seco: desenrédalo húmedo y con acondicionador.", "Crema para rizos y deja que se seque solo o con difusor.", "Lados cada 3 a 4 semanas."],
  rapado: ["Rapa parejo cada 1 a 2 semanas.", "Hidrata el cuero cabelludo.", "Protector solar en la cabeza si estás al sol."],
  largo: ["Capas para quitarle peso y darle movimiento.", "Protector de calor si usas secadora o plancha.", "Despunta cada 8 a 10 semanas."],
  bob: ["Sécalo con cepillo redondo hacia adentro.", "Un poco de aceite en las puntas.", "Retoca cada 6 a 8 semanas."],
};

// which drawing each text describes
const pick = (t, reglas, def) => { for (const [k, re] of reglas) if (re.test(t)) return k; return def; };
export function corteDe(t, mujer) {
  // the name of the cut wins over a description ("crop texturizado… con volumen arriba" is a crop)
  return pick(t, [["rapado", /rapad|buzz|militar|al ras|a m[aá]quina/i], ["cortinas", /cortina|curtain|raya (en|al) medio|middle part/i], ["rizos", /rizo|chino|ondul|curly/i],
    ["crop", /\bcrop\b|french crop/i], ["copete", /quiff|tup[eé]|pompadour|copete/i], ["copete", /volumen arriba|altura|hacia arriba/i], ["atras", /hacia atr[aá]s|slick|peinado atr/i], ["raya", /raya|side part|ivy|cl[aá]sico/i],
    ["bob", /bob|altura de la mand[ií]bula|a la mand[ií]bula/i], ["largo", /largo|melena|capas|hombro/i], ["crop", /crop|flequillo|textur/i]], mujer ? "largo" : "crop");
}
export const barbaDe = t => pick(t, [["limpio", /afeit|sin barba|rasurad/i], ["candado", /candado|goatee|perilla/i], ["sombra", /d[ií]as|incipiente|sombra|stubble|3 a 5 mm/i], ["completa", /completa|larga|full/i], ["bigote", /bigote/i], ["corta", /box|corta|recortad|pareja|mm/i]], "corta");
export const cejasDe = t => pick(t, [["alto", /arco (alto|marcado)|muy arqueada/i], ["recta", /recta|plana|horizontal/i], ["arco", /arco|arque/i]], "arco");
export const lentesDe = t => pick(t, [["browline", /browline|clubmaster|ceja|grueso arriba/i], ["aviador", /aviador/i], ["gato", /gato|cat/i], ["redondo", /redond|circular/i], ["ovalado", /ovalad/i], ["cuadrado", /cuadrad|wayfarer|grues/i], ["rectangular", /rectang/i]], null);
export const evita = t => /evit|no uses|mejor no|no te van|aleja/i.test(t);

const svg = (inner, vb = "0 0 120 128", cls = "") => `<svg class="ilu ${cls}" viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
export const dibujoCorte = k => svg(CARA + (PELO[k] || PELO.crop));
export const dibujoBarba = k => svg(CARA + PELO.crop + (BARBA[k] || ""));
export const dibujoCejas = k => svg(CEJAS[k] || CEJAS.arco, "0 0 120 80", "ilu-ancho");
export const dibujoLentes = (k, tachado) => svg((LENTES[k] || LENTES.rectangular) + PUENTE + (tachado ? `<path class="ilu-x" d="M14 72L106 12"/>` : ""), "0 0 120 80", "ilu-ancho");
export const nombreDe = k => NOMBRE[k] || "";
export const peinarDe = k => PEINAR[k] || PEINAR.crop;

// real photos of each style (Unsplash, free licence, linked from their image server)
const FOTO = {
  rapado: "1645857196258-0cfa436b38db",
  crop: "1673118306669-ba0aa4189636",
  copete: "1456327102063-fb5054efe647",
  raya: "1692643365655-20c69b993785",
  atras: "1584029307290-2acd5258bde4",
  rizos: "1790270577185-4b7680364174",
  cortinas: "1741352423933-43ce171ea6ed",
  largo: "1678567535515-e23d231697a1",
  bob: "1608347183661-cbc3ecf769ce",
  sombra: "1545996124-0501ebae84d0",
  corta: "1618049049816-43a00d5b0c3d",
  completa: "1607346256330-dee7af15f7c5",
  candado: "1563241838-1734b7a0aba4",
  bigote: "1600364768707-1385e68a48f6",
  limpio: "1600603406200-5b2a104684ac",
  rectangular: "1752486268217-7c925730663b",
  redondo: "1568602471122-7832951cc4c5",
  aviador: "1578773729191-61366a60b850",
  cuadrado: "1723607741190-53c0e24077bf",
  browline: "1772009288423-96090d2998c7",
  ovalado: "1552942361-b4aaa841ac5e",
  gato: "1766228609859-4678b87ea373",
};
export const fotoDe = (k, w = 480) => FOTO[k] ? `https://images.unsplash.com/photo-${FOTO[k]}?w=${w}&h=${Math.round(w * 1.25)}&fit=crop&crop=faces&q=70&auto=format` : "";

// approximate price of each action in Mexico, in MXN [low, high] (clinics vary a lot by city; shown as a range)
export const PRECIO = {
  c_corte: [150, 500], c_peinado: [150, 400], c_barba: [150, 400], c_maquillaje: [400, 1500], c_cejas: [150, 600], c_piel: [600, 2000],
  c_spf: [250, 600], c_grasa: [0, 0], c_sodio: [0, 0], c_sueno: [0, 0], c_postura: [0, 0], c_mewing: [0, 0], c_patillas: [0, 150],
  c_lentes: [1500, 6000], c_labios: [80, 250], c_masaje: [0, 0], c_cuello_gym: [0, 800], c_retinol: [300, 900], c_fumar: [0, 0],
  c_dientes: [600, 1500], c_minox_barba: [400, 1200], c_autobronceador: [250, 600], c_guasha: [200, 600], c_chicle: [100, 300], c_caida: [700, 1800],
  c_laser: [3000, 12000], c_peeling: [2500, 9000], c_rf: [5000, 20000], c_blanq: [3000, 8000], c_orto: [25000, 80000],
  c_microneedling: [3000, 10000], c_rel_menton: [6000, 14000], c_rel_mand: [12000, 30000], c_rel_labios: [5000, 10000],
  c_rel_pom: [8000, 20000], c_rel_ojeras: [6000, 12000], c_rinomod: [6000, 12000], c_btx_mas: [5000, 10000], c_btx_ceja: [3000, 6000],
  c_enzimas: [4000, 12000], c_lipo_papada: [25000, 50000], c_hilos: [12000, 35000], c_microblading: [3500, 8000], c_glp1: [3500, 7000],
  c_rino: [70000, 150000], c_genio: [60000, 120000], c_imp_menton: [40000, 80000], c_imp_mand: [90000, 180000], c_bich: [20000, 40000],
  c_canto: [40000, 90000], c_blefaro: [35000, 70000], c_lift_ceja: [50000, 100000], c_liplift: [30000, 60000], c_oto: [30000, 60000],
  c_imp_pom: [70000, 140000], c_red_pom: [90000, 180000], c_bimax: [180000, 350000], c_bsso: [120000, 250000], c_lifting: [120000, 250000],
  c_injerto: [45000, 120000], c_injerto_barba: [40000, 90000],
};
