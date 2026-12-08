import { TypeEtablissement } from '../modeles/erp';
import {
  LangueSupportee,
  obtenir_langue_globale,
} from './internationalisation';

/**
 * Dictionnaire centralisé d'adaptation contextuelle et multilingue.
 * Aucun libellé métier dépendant du type d'établissement ou de la langue ne doit être codé en dur.
 */
export interface DictionnaireTerminologie {
  type_etablissement: TypeEtablissement;
  badge_type_libelle: string;
  libelle_type_complet: string;
  apprenant_singulier: string;
  apprenant_pluriel: string;
  apprenant_defini: string;
  enseignant_singulier: string;
  enseignant_pluriel: string;
  unite_singulier: string;
  unite_pluriel: string;
  libelle_categorie_unite: string;
  contenu_singulier: string;
  contenu_pluriel: string;
  libelle_poids_contenu: string;
  periode_singulier: string;
  periode_pluriel: string;
  libelle_evaluation: string;
  libelle_issue_parcours: string;
  documents_officiels: string[];
  libelle_modele_facturation: string;
  pieces_admission_requises: string[];
  etape_tuteurs_active: boolean;
  module_stages_actif: boolean;
  suivi_credits_actif: boolean;
  conseil_classe_actif: boolean;
  etapes_parcours: {
    etape: 1 | 2 | 3 | 4 | 5;
    libelle: string;
    libelle_court: string;
    description: string;
  }[];
  libelles_indicateurs: {
    apprenants_actifs: string;
    metrique_academique_principale: string;
    metrique_specifique_mise_en_avant: string;
  };
}

export const DICTIONNAIRES_TERMINOLOGIE: Record<TypeEtablissement, DictionnaireTerminologie> = {
  PRO: {
    type_etablissement: 'PRO',
    badge_type_libelle: 'PRO',
    libelle_type_complet: 'École Professionnelle & Technique',
    apprenant_singulier: 'Apprenant',
    apprenant_pluriel: 'Apprenants',
    apprenant_defini: "l'apprenant",
    enseignant_singulier: 'Formateur',
    enseignant_pluriel: 'Formateurs',
    unite_singulier: 'Filière / Métier',
    unite_pluriel: 'Filières & Métiers',
    libelle_categorie_unite: 'Type de formation',
    contenu_singulier: 'Module',
    contenu_pluriel: 'Modules pratiques & théoriques',
    libelle_poids_contenu: 'Volume horaire',
    periode_singulier: 'Session',
    periode_pluriel: 'Sessions (3 à 6 mois)',
    libelle_evaluation: 'Notes de modules & évaluation de stage',
    libelle_issue_parcours: 'Certification & Insertion professionnelle',
    documents_officiels: [
      'Certificat de fin d’études',
      'Attestation de réussite',
      'Attestation de stage',
      'Badge stagiaire QR',
    ],
    libelle_modele_facturation: 'Frais d’inscription + 3 tranches par session',
    pieces_admission_requises: [
      'Acte de naissance ou Carte électorale (CIN)',
      'Preuve de dernière classe fréquentée',
      '2 photos d’identité récentes',
    ],
    etape_tuteurs_active: false,
    module_stages_actif: true,
    suivi_credits_actif: false,
    conseil_classe_actif: false,
    etapes_parcours: [
      { etape: 1, libelle: 'Inscrit', libelle_court: 'Inscrit', description: 'Dossier administratif et 1ère tranche validés' },
      { etape: 2, libelle: 'En formation', libelle_court: 'Formation', description: 'Cours théoriques et ateliers pratiques' },
      { etape: 3, libelle: 'En stage', libelle_court: 'Stage', description: 'Immersion en entreprise partenaire' },
      { etape: 4, libelle: 'Éligible graduation', libelle_court: 'Éligible', description: 'Notes, stage et solde conformes' },
      { etape: 5, libelle: 'Certifié / Alumni', libelle_court: 'Certifié', description: 'Certificat officiel remis' },
    ],
    libelles_indicateurs: {
      apprenants_actifs: 'Apprenants actifs',
      metrique_academique_principale: 'Moyenne modules',
      metrique_specifique_mise_en_avant: 'Placement en stage',
    },
  },
  SCOLAIRE: {
    type_etablissement: 'SCOLAIRE',
    badge_type_libelle: 'SCOLAIRE',
    libelle_type_complet: 'Établissement Scolaire (Fondamental & Secondaire)',
    apprenant_singulier: 'Élève',
    apprenant_pluriel: 'Élèves',
    apprenant_defini: "l'élève",
    enseignant_singulier: 'Professeur',
    enseignant_pluriel: 'Professeurs & Maîtres',
    unite_singulier: 'Classe / Niveau',
    unite_pluriel: 'Classes & Niveaux',
    libelle_categorie_unite: 'Cycle scolaire',
    contenu_singulier: 'Matière',
    contenu_pluriel: 'Matières & Coefficients',
    libelle_poids_contenu: 'Coefficient',
    periode_singulier: 'Trimestre',
    periode_pluriel: 'Trimestres (Contrôles 1 à 4)',
    libelle_evaluation: 'Bulletins périodiques & Examens d’État',
    libelle_issue_parcours: 'Passage de classe, Redoublement ou Examens d’État',
    documents_officiels: [
      'Bulletin périodique',
      'Certificat de scolarité',
      'Attestation de passage',
      'Carnet de correspondance',
    ],
    libelle_modele_facturation: 'Inscription + 3 versements trimestriels + options (cantine/transport)',
    pieces_admission_requises: [
      'Acte de naissance officiel',
      'Carnet scolaire précédent',
      'Certificat de santé et carnet vaccinal',
      'Photo d’identité',
    ],
    etape_tuteurs_active: true,
    module_stages_actif: false,
    suivi_credits_actif: false,
    conseil_classe_actif: true,
    etapes_parcours: [
      { etape: 1, libelle: 'Inscrit', libelle_court: 'Inscrit', description: 'Tuteurs enregistrés et inscription validée' },
      { etape: 2, libelle: 'Trimestre 1', libelle_court: 'Trim. 1', description: 'Évaluations et bulletin du 1er trimestre' },
      { etape: 3, libelle: 'Trimestre 2', libelle_court: 'Trim. 2', description: 'Suivi mi-année et conseil intermédiaire' },
      { etape: 4, libelle: 'Trimestre 3', libelle_court: 'Trim. 3', description: 'Synthèse annuelle ou Examens d’État' },
      { etape: 5, libelle: 'Admis en classe supérieure', libelle_court: 'Admis', description: 'Décision finale du conseil de classe' },
    ],
    libelles_indicateurs: {
      apprenants_actifs: 'Élèves inscrits',
      metrique_academique_principale: 'Moyenne générale',
      metrique_specifique_mise_en_avant: 'Taux de réussite',
    },
  },
  UNIVERSITE: {
    type_etablissement: 'UNIVERSITE',
    badge_type_libelle: 'UNIVERSITÉ',
    libelle_type_complet: 'Université & Institut Supérieur (LMD)',
    apprenant_singulier: 'Étudiant',
    apprenant_pluriel: 'Étudiants',
    apprenant_defini: "l'étudiant",
    enseignant_singulier: 'Enseignant-chercheur',
    enseignant_pluriel: 'Enseignants-chercheurs & Chargés de cours',
    unite_singulier: 'Faculté / Parcours',
    unite_pluriel: 'Facultés & Parcours',
    libelle_categorie_unite: 'Faculté / Département',
    contenu_singulier: 'Unité d’Enseignement (UE)',
    contenu_pluriel: 'Unités d’Enseignement (UE) & Crédits ECTS',
    libelle_poids_contenu: 'Crédits ECTS',
    periode_singulier: 'Semestre',
    periode_pluriel: 'Semestres (S1, S2)',
    libelle_evaluation: 'Contrôle continu, Examens & Rattrapages',
    libelle_issue_parcours: 'Mémoire, Soutenance & Diplôme',
    documents_officiels: [
      'Relevé de notes officiel (Transcript)',
      'Attestation de fréquentation',
      'Attestation de réussite',
      'Diplôme universitaire',
    ],
    libelle_modele_facturation: 'Admission + frais par semestre ou au prorata des crédits ECTS',
    pieces_admission_requises: [
      'Diplôme de fin d’études secondaires (Bac II / NS4)',
      'Relevés de notes officiels',
      'Acte de naissance',
      'Carte d’Identification Nationale (CIN / NIF)',
      'Photo d’identité',
    ],
    etape_tuteurs_active: false,
    module_stages_actif: true,
    suivi_credits_actif: true,
    conseil_classe_actif: false,
    etapes_parcours: [
      { etape: 1, libelle: 'Admis', libelle_court: 'Admis', description: 'Inscription pédagogique aux UE validée' },
      { etape: 2, libelle: 'Semestre impair', libelle_court: 'Sem. 1', description: 'Contrôle continu et examens S1' },
      { etape: 3, libelle: 'Semestre pair', libelle_court: 'Sem. 2', description: 'Validation des crédits ECTS et rattrapages' },
      { etape: 4, libelle: 'Mémoire / Stage', libelle_court: 'Mémoire', description: 'Encadrement recherche ou stage de fin d’études' },
      { etape: 5, libelle: 'Soutenance & Diplômé', libelle_court: 'Diplômé', description: 'Procès-verbal de jury et grade conféré' },
    ],
    libelles_indicateurs: {
      apprenants_actifs: 'Étudiants actifs',
      metrique_academique_principale: 'Crédits validés',
      metrique_specifique_mise_en_avant: 'Soutenances planifiées',
    },
  },
};

const DICTIONNAIRES_TERMINOLOGIE_LANGUES: Record<
  LangueSupportee,
  Record<TypeEtablissement, DictionnaireTerminologie>
> = {
  fr: DICTIONNAIRES_TERMINOLOGIE,
  en: {
    PRO: {
      ...DICTIONNAIRES_TERMINOLOGIE.PRO,
      badge_type_libelle: 'VOCATIONAL',
      libelle_type_complet: 'Vocational & Technical Training Center',
      apprenant_singulier: 'Trainee',
      apprenant_pluriel: 'Trainees',
      apprenant_defini: 'the trainee',
      enseignant_singulier: 'Instructor',
      enseignant_pluriel: 'Instructors',
      unite_singulier: 'Trade / Track',
      unite_pluriel: 'Trades & Tracks',
      libelle_categorie_unite: 'Training type',
      contenu_singulier: 'Module',
      contenu_pluriel: 'Practical & Theory Modules',
      libelle_poids_contenu: 'Contact hours',
      periode_singulier: 'Session',
      periode_pluriel: 'Sessions (3 to 6 months)',
      libelle_evaluation: 'Module grades & internship evaluation',
      libelle_issue_parcours: 'Certification & Job Placement',
      documents_officiels: [
        'Completion Certificate',
        'Certificate of Achievement',
        'Internship Certificate',
        'Trainee QR Badge',
      ],
      libelle_modele_facturation: 'Registration fee + 3 installments per session',
      pieces_admission_requises: [
        'Birth certificate or National ID card',
        'Proof of last completed grade',
        '2 recent ID photos',
      ],
      etapes_parcours: [
        { etape: 1, libelle: 'Enrolled', libelle_court: 'Enrolled', description: 'Admin file and 1st installment approved' },
        { etape: 2, libelle: 'In Training', libelle_court: 'Training', description: 'Theory classes and practical workshops' },
        { etape: 3, libelle: 'In Internship', libelle_court: 'Internship', description: 'On-site immersion at partner company' },
        { etape: 4, libelle: 'Graduation Eligible', libelle_court: 'Eligible', description: 'Grades, internship, and balance cleared' },
        { etape: 5, libelle: 'Certified / Alumni', libelle_court: 'Certified', description: 'Official certificate issued' },
      ],
      libelles_indicateurs: {
        apprenants_actifs: 'Active trainees',
        metrique_academique_principale: 'Module average',
        metrique_specifique_mise_en_avant: 'Internship placement',
      },
    },
    SCOLAIRE: {
      ...DICTIONNAIRES_TERMINOLOGIE.SCOLAIRE,
      badge_type_libelle: 'K-12 SCHOOL',
      libelle_type_complet: 'Primary & Secondary School (K-12)',
      apprenant_singulier: 'Student',
      apprenant_pluriel: 'Students',
      apprenant_defini: 'the student',
      enseignant_singulier: 'Teacher',
      enseignant_pluriel: 'Teachers & Faculty',
      unite_singulier: 'Class / Grade',
      unite_pluriel: 'Classes & Grades',
      libelle_categorie_unite: 'School cycle',
      contenu_singulier: 'Subject',
      contenu_pluriel: 'Subjects & Weights',
      libelle_poids_contenu: 'Weight',
      periode_singulier: 'Term',
      periode_pluriel: 'Terms (Assessments 1 to 4)',
      libelle_evaluation: 'Term report cards & national exams',
      libelle_issue_parcours: 'Grade promotion, repetition, or national exams',
      documents_officiels: [
        'Term Report Card',
        'Certificate of Enrollment',
        'Promotion Certificate',
        'Parent Liaison Logbook',
      ],
      libelle_modele_facturation: 'Registration + 3 term installments + options (meals/transport)',
      pieces_admission_requises: [
        'Official birth certificate',
        'Previous school report card',
        'Health & immunization certificate',
        'ID photo',
      ],
      etapes_parcours: [
        { etape: 1, libelle: 'Enrolled', libelle_court: 'Enrolled', description: 'Guardians registered and enrollment approved' },
        { etape: 2, libelle: 'Term 1', libelle_court: 'Term 1', description: '1st term assessments and report card' },
        { etape: 3, libelle: 'Term 2', libelle_court: 'Term 2', description: 'Mid-year review and faculty council' },
        { etape: 4, libelle: 'Term 3', libelle_court: 'Term 3', description: 'Annual summary or state exams' },
        { etape: 5, libelle: 'Promoted', libelle_court: 'Promoted', description: 'Final class council promotion decision' },
      ],
      libelles_indicateurs: {
        apprenants_actifs: 'Enrolled students',
        metrique_academique_principale: 'Overall average',
        metrique_specifique_mise_en_avant: 'Pass rate',
      },
    },
    UNIVERSITE: {
      ...DICTIONNAIRES_TERMINOLOGIE.UNIVERSITE,
      badge_type_libelle: 'UNIVERSITY',
      libelle_type_complet: 'University & Higher Education Institute (LMD)',
      apprenant_singulier: 'Student',
      apprenant_pluriel: 'Students',
      apprenant_defini: 'the student',
      enseignant_singulier: 'Professor / Lecturer',
      enseignant_pluriel: 'Professors & Lecturers',
      unite_singulier: 'Faculty / Degree Track',
      unite_pluriel: 'Faculties & Programs',
      libelle_categorie_unite: 'Faculty / Department',
      contenu_singulier: 'Course Unit (CU)',
      contenu_pluriel: 'Course Units & ECTS Credits',
      libelle_poids_contenu: 'ECTS Credits',
      periode_singulier: 'Semester',
      periode_pluriel: 'Semesters (S1, S2)',
      libelle_evaluation: 'Continuous assessment, exams & retakes',
      libelle_issue_parcours: 'Thesis, Defense & Degree',
      documents_officiels: [
        'Official Academic Transcript',
        'Enrollment Verification',
        'Certificate of Achievement',
        'University Diploma',
      ],
      libelle_modele_facturation: 'Admission + semester tuition or per-credit billing',
      pieces_admission_requises: [
        'High school diploma (Bac / Secondary)',
        'Official academic transcripts',
        'Birth certificate',
        'National ID / Passport',
        'ID photo',
      ],
      etapes_parcours: [
        { etape: 1, libelle: 'Admitted', libelle_court: 'Admitted', description: 'Course unit registration approved' },
        { etape: 2, libelle: 'Fall Semester', libelle_court: 'Sem. 1', description: 'Continuous assessment and S1 finals' },
        { etape: 3, libelle: 'Spring Semester', libelle_court: 'Sem. 2', description: 'ECTS credit validation and retakes' },
        { etape: 4, libelle: 'Thesis / Internship', libelle_court: 'Thesis', description: 'Research supervision or capstone internship' },
        { etape: 5, libelle: 'Defense & Graduated', libelle_court: 'Graduated', description: 'Jury minutes and degree conferred' },
      ],
      libelles_indicateurs: {
        apprenants_actifs: 'Active students',
        metrique_academique_principale: 'Validated credits',
        metrique_specifique_mise_en_avant: 'Scheduled defenses',
      },
    },
  },
  es: {
    PRO: {
      ...DICTIONNAIRES_TERMINOLOGIE.PRO,
      badge_type_libelle: 'TÉCNICO',
      libelle_type_complet: 'Centro de Formación Profesional y Técnica',
      apprenant_singulier: 'Aprendiz',
      apprenant_pluriel: 'Aprendices',
      apprenant_defini: 'el aprendiz',
      enseignant_singulier: 'Formador',
      enseignant_pluriel: 'Formadores',
      unite_singulier: 'Especialidad / Oficio',
      unite_pluriel: 'Especialidades y Oficios',
      libelle_categorie_unite: 'Tipo de formación',
      contenu_singulier: 'Módulo',
      contenu_pluriel: 'Módulos prácticos y teóricos',
      libelle_poids_contenu: 'Carga horaria',
      periode_singulier: 'Sesión',
      periode_pluriel: 'Sesiones (3 a 6 meses)',
      libelle_evaluation: 'Notas de módulos y evaluación de prácticas',
      libelle_issue_parcours: 'Certificación e Inserción laboral',
      documents_officiels: [
        'Certificado de fin de estudios',
        'Constancia de aprobación',
        'Certificado de prácticas',
        'Carné QR de aprendiz',
      ],
      libelle_modele_facturation: 'Matrícula + 3 cuotas por sesión',
      pieces_admission_requises: [
        'Acta de nacimiento o documento de identidad',
        'Comprobante del último grado cursado',
        '2 fotos tamaño carné recientes',
      ],
      etapes_parcours: [
        { etape: 1, libelle: 'Inscrito', libelle_court: 'Inscrito', description: 'Expediente y primera cuota validados' },
        { etape: 2, libelle: 'En formación', libelle_court: 'Formación', description: 'Clases teóricas y talleres prácticos' },
        { etape: 3, libelle: 'En prácticas', libelle_court: 'Prácticas', description: 'Inmersión en empresa asociada' },
        { etape: 4, libelle: 'Apto para graduación', libelle_court: 'Apto', description: 'Notas, prácticas y saldo al día' },
        { etape: 5, libelle: 'Certificado / Egresado', libelle_court: 'Certificado', description: 'Certificado oficial entregado' },
      ],
      libelles_indicateurs: {
        apprenants_actifs: 'Aprendices activos',
        metrique_academique_principale: 'Promedio módulos',
        metrique_specifique_mise_en_avant: 'Colocación en prácticas',
      },
    },
    SCOLAIRE: {
      ...DICTIONNAIRES_TERMINOLOGIE.SCOLAIRE,
      badge_type_libelle: 'ESCOLAR',
      libelle_type_complet: 'Centro Escolar (Primaria y Secundaria)',
      apprenant_singulier: 'Alumno',
      apprenant_pluriel: 'Alumnos',
      apprenant_defini: 'el alumno',
      enseignant_singulier: 'Profesor',
      enseignant_pluriel: 'Profesores y Maestros',
      unite_singulier: 'Clase / Grado',
      unite_pluriel: 'Clases y Grados',
      libelle_categorie_unite: 'Ciclo escolar',
      contenu_singulier: 'Asignatura',
      contenu_pluriel: 'Asignaturas y Coeficientes',
      libelle_poids_contenu: 'Coeficiente',
      periode_singulier: 'Trimestre',
      periode_pluriel: 'Trimestres (Evaluaciones 1 a 4)',
      libelle_evaluation: 'Boletines periódicos y exámenes oficiales',
      libelle_issue_parcours: 'Promoción, repetición o exámenes nacionales',
      documents_officiels: [
        'Boletín de calificaciones',
        'Certificado de escolaridad',
        'Constancia de promoción',
        'Agenda de correspondencia',
      ],
      libelle_modele_facturation: 'Matrícula + 3 cuotas trimestrales + opciones (comedor/transporte)',
      pieces_admission_requises: [
        'Acta de nacimiento oficial',
        'Boletín escolar anterior',
        'Certificado médico y vacunas',
        'Foto tipo carné',
      ],
      etapes_parcours: [
        { etape: 1, libelle: 'Inscrito', libelle_court: 'Inscrito', description: 'Tutores registrados e inscripción validada' },
        { etape: 2, libelle: 'Trimestre 1', libelle_court: 'Trim. 1', description: 'Evaluaciones y boletín del 1er trimestre' },
        { etape: 3, libelle: 'Trimestre 2', libelle_court: 'Trim. 2', description: 'Seguimiento intermedio y consejo' },
        { etape: 4, libelle: 'Trimestre 3', libelle_court: 'Trim. 3', description: 'Síntesis anual o exámenes oficiales' },
        { etape: 5, libelle: 'Promovido', libelle_court: 'Promovido', description: 'Decisión final del consejo académico' },
      ],
      libelles_indicateurs: {
        apprenants_actifs: 'Alumnos inscritos',
        metrique_academique_principale: 'Promedio general',
        metrique_specifique_mise_en_avant: 'Tasa de aprobación',
      },
    },
    UNIVERSITE: {
      ...DICTIONNAIRES_TERMINOLOGIE.UNIVERSITE,
      badge_type_libelle: 'UNIVERSIDAD',
      libelle_type_complet: 'Universidad e Instituto Superior (LMD)',
      apprenant_singulier: 'Estudiante',
      apprenant_pluriel: 'Estudiantes',
      apprenant_defini: 'el estudiante',
      enseignant_singulier: 'Docente investigador',
      enseignant_pluriel: 'Docentes e Investigadores',
      unite_singulier: 'Facultad / Carrera',
      unite_pluriel: 'Facultades y Carreras',
      libelle_categorie_unite: 'Facultad / Departamento',
      contenu_singulier: 'Asignatura / UE',
      contenu_pluriel: 'Unidades Curriculares y Créditos ECTS',
      libelle_poids_contenu: 'Créditos ECTS',
      periode_singulier: 'Semestre',
      periode_pluriel: 'Semestres (S1, S2)',
      libelle_evaluation: 'Evaluación continua, exámenes y recuperación',
      libelle_issue_parcours: 'Tesis, Defensa y Título',
      documents_officiels: [
        'Certificado oficial de notas (Transcript)',
        'Constancia de estudios',
        'Certificado de aprobación',
        'Título universitario',
      ],
      libelle_modele_facturation: 'Admisión + arancel semestral o por créditos ECTS',
      pieces_admission_requises: [
        'Título de educación secundaria / Bachillerato',
        'Certificados oficiales de notas',
        'Acta de nacimiento',
        'Documento Nacional de Identidad',
        'Foto tipo carné',
      ],
      etapes_parcours: [
        { etape: 1, libelle: 'Admitido', libelle_court: 'Admitido', description: 'Inscripción académica validada' },
        { etape: 2, libelle: 'Semestre 1', libelle_court: 'Sem. 1', description: 'Evaluación continua y finales S1' },
        { etape: 3, libelle: 'Semestre 2', libelle_court: 'Sem. 2', description: 'Validación de créditos ECTS y recuperatorios' },
        { etape: 4, libelle: 'Tesis / Prácticas', libelle_court: 'Tesis', description: 'Tutoría de investigación o prácticas finales' },
        { etape: 5, libelle: 'Defensa y Titulado', libelle_court: 'Titulado', description: 'Acta de tribunal y grado otorgado' },
      ],
      libelles_indicateurs: {
        apprenants_actifs: 'Estudiantes activos',
        metrique_academique_principale: 'Créditos aprobados',
        metrique_specifique_mise_en_avant: 'Defensas programadas',
      },
    },
  },
  ht: {
    PRO: {
      ...DICTIONNAIRES_TERMINOLOGIE.PRO,
      badge_type_libelle: 'PWOFESYONÈL',
      libelle_type_complet: 'Lekòl Pwofesyonèl ak Teknik',
      apprenant_singulier: 'Apran',
      apprenant_pluriel: 'Apran yo',
      apprenant_defini: 'apran nan',
      enseignant_singulier: 'Fòmatè',
      enseignant_pluriel: 'Fòmatè yo',
      unite_singulier: 'Filyè / Metye',
      unite_pluriel: 'Filyè & Metye',
      libelle_categorie_unite: 'Kalite fòmasyon',
      contenu_singulier: 'Modil',
      contenu_pluriel: 'Modil pratik ak teyorik',
      libelle_poids_contenu: 'Volim èdtan',
      periode_singulier: 'Sesyon',
      periode_pluriel: 'Sesyon (3 a 6 mwa)',
      libelle_evaluation: 'Nòt modil & evalyasyon estaj',
      libelle_issue_parcours: 'Sètifikasyon & Entegrasyon pwofesyonèl',
      documents_officiels: [
        'Sètifika fen etid',
        'Atèstasyon reyisit',
        'Atèstasyon estaj',
        'Badj estajyè QR',
      ],
      libelle_modele_facturation: 'Frè enskripsyon + 3 vèsman pa sesyon',
      pieces_admission_requises: [
        'Ak nesans oswa Kat Idantifikasyon Nasyonal (CIN)',
        'Prèv dènye klas ou te fè',
        '2 foto idantite resan',
      ],
      etapes_parcours: [
        { etape: 1, libelle: 'Enskri', libelle_court: 'Enskri', description: 'Dosye administratif ak 1ye vèsman valide' },
        { etape: 2, libelle: 'An fòmasyon', libelle_court: 'Fòmasyon', description: 'Kou teyorik ak atelye pratik' },
        { etape: 3, libelle: 'Nan estaj', libelle_court: 'Estaj', description: 'Pratik nan antrepriz patnè' },
        { etape: 4, libelle: 'Elijib pou gradyasyon', libelle_court: 'Elijib', description: 'Nòt, estaj ak balans kòb konfòm' },
        { etape: 5, libelle: 'Sètifye / Ansyen elèv', libelle_court: 'Sètifye', description: 'Sètifika ofisyèl remèt' },
      ],
      libelles_indicateurs: {
        apprenants_actifs: 'Apran aktif',
        metrique_academique_principale: 'Mwayèn modil yo',
        metrique_specifique_mise_en_avant: 'Plasman nan estaj',
      },
    },
    SCOLAIRE: {
      ...DICTIONNAIRES_TERMINOLOGIE.SCOLAIRE,
      badge_type_libelle: 'ESKOLÈ',
      libelle_type_complet: 'Lekòl Klasik (Fondamantal & Segondè)',
      apprenant_singulier: 'Elèv',
      apprenant_pluriel: 'Elèv yo',
      apprenant_defini: 'elèv la',
      enseignant_singulier: 'Pwofesè',
      enseignant_pluriel: 'Pwofesè & Mèt klas',
      unite_singulier: 'Klas / Nivo',
      unite_pluriel: 'Klas & Nivo',
      libelle_categorie_unite: 'Sik eskolè',
      contenu_singulier: 'Matyè',
      contenu_pluriel: 'Matyè & Koyefisyan',
      libelle_poids_contenu: 'Koyefisyan',
      periode_singulier: 'Trimès',
      periode_pluriel: 'Trimès (Kontwòl 1 a 4)',
      libelle_evaluation: 'Kanè peryodik & Egzamen Leta',
      libelle_issue_parcours: 'Pasaj klas, Redoubleman oswa Egzamen Leta',
      documents_officiels: [
        'Kanè peryodik',
        'Sètifika eskolarite',
        'Atèstasyon pasaj',
        'Kanè korespondans',
      ],
      libelle_modele_facturation: 'Enskripsyon + 3 vèsman trimestriyèl + opsyon (kantin/transpò)',
      pieces_admission_requises: [
        'Ak nesans ofisyèl',
        'Ansyen kanè lekòl',
        'Sètifika sante ak vaksen',
        'Foto idantite',
      ],
      etapes_parcours: [
        { etape: 1, libelle: 'Enskri', libelle_court: 'Enskri', description: 'Paran/responsab anrejistre epi enskripsyon valide' },
        { etape: 2, libelle: 'Trimès 1', libelle_court: 'Trim. 1', description: 'Evalyasyon ak kanè 1ye trimès' },
        { etape: 3, libelle: 'Trimès 2', libelle_court: 'Trim. 2', description: 'Swivi mitan ane ak konsèy klas' },
        { etape: 4, libelle: 'Trimès 3', libelle_court: 'Trim. 3', description: 'Sentèz anyèl oswa Egzamen Leta' },
        { etape: 5, libelle: 'Admèt nan klas siperyè', libelle_court: 'Admèt', description: 'Desizyon final konsèy klas la' },
      ],
      libelles_indicateurs: {
        apprenants_actifs: 'Elèv enskri',
        metrique_academique_principale: 'Mwayèn jeneral',
        metrique_specifique_mise_en_avant: 'To reyisit',
      },
    },
    UNIVERSITE: {
      ...DICTIONNAIRES_TERMINOLOGIE.UNIVERSITE,
      badge_type_libelle: 'INIVÈSITE',
      libelle_type_complet: 'Inivèsite & Enstiti Siperyè (LMD)',
      apprenant_singulier: 'Etidyan',
      apprenant_pluriel: 'Etidyan yo',
      apprenant_defini: 'etidyan an',
      enseignant_singulier: 'Pwofesè-chèchè',
      enseignant_pluriel: 'Pwofesè-chèchè & Chaje kou',
      unite_singulier: 'Fakilte / Pakou',
      unite_pluriel: 'Fakilte & Pakou',
      libelle_categorie_unite: 'Fakilte / Depatman',
      contenu_singulier: 'Inite Ansèyman (UE)',
      contenu_pluriel: 'Inite Ansèyman (UE) & Kredi ECTS',
      libelle_poids_contenu: 'Kredi ECTS',
      periode_singulier: 'Semès',
      periode_pluriel: 'Semès (S1, S2)',
      libelle_evaluation: 'Kontwòl kontini, Egzamen & Reprann',
      libelle_issue_parcours: 'Memwa, Soutnans & Diplòm',
      documents_officiels: [
        'Relve nòt ofisyèl (Transcript)',
        'Atèstasyon frekantasyon',
        'Atèstasyon reyisit',
        'Diplòm inivèsitè',
      ],
      libelle_modele_facturation: 'Admisyon + frè pa semès oswa pa kredi ECTS',
      pieces_admission_requises: [
        'Diplòm fen etid segondè (Bako II / NS4)',
        'Relve nòt ofisyèl',
        'Ak nesans',
        'Kat Idantifikasyon Nasyonal (CIN / NIF)',
        'Foto idantite',
      ],
      etapes_parcours: [
        { etape: 1, libelle: 'Admèt', libelle_court: 'Admèt', description: 'Enskripsyon pedagojik nan kou yo valide' },
        { etape: 2, libelle: 'Premye Semès', libelle_court: 'Sem. 1', description: 'Kontwòl kontini ak egzamen S1' },
        { etape: 3, libelle: 'Dezyèm Semès', libelle_court: 'Sem. 2', description: 'Validasyon kredi ECTS ak reprann' },
        { etape: 4, libelle: 'Memwa / Estaj', libelle_court: 'Memwa', description: 'Ankadreman rechèch oswa estaj fen etid' },
        { etape: 5, libelle: 'Soutnans & Diplome', libelle_court: 'Diplome', description: 'Pwosè vèbal jiri ak diplòm remèt' },
      ],
      libelles_indicateurs: {
        apprenants_actifs: 'Etidyan aktif',
        metrique_academique_principale: 'Kredi valide',
        metrique_specifique_mise_en_avant: 'Soutnans planifye',
      },
    },
  },
};

export function obtenir_terminologie(
  type: TypeEtablissement,
  langue: LangueSupportee = obtenir_langue_globale()
): DictionnaireTerminologie {
  return (
    DICTIONNAIRES_TERMINOLOGIE_LANGUES[langue]?.[type] ??
    DICTIONNAIRES_TERMINOLOGIE[type]
  );
}
