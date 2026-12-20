export const en = {
  // Navigation
  nav: {
    dashboard: "Dashboard",
    timeline: "Timeline",
    assistant: "Soma AI",
    biomarkers: "Biomarkers",
    labResults: "Lab results",
    medications: "Medications",
    visits: "Visits",
    diagnoses: "Diagnoses",
    allergies: "Allergies",
    vaccines: "Vaccines",
    imaging: "Imaging",
    journal: "Journal",
    notes: "Health notes",
    lifestyle: "Lifestyle",
    notifications: "Notifications",
    report: "Doctor report",
    settings: "Settings",
    records: "Records",
    labsVitals: "Labs & Vitals",
    care: "Care",
    showAll: "Show all sections",
    showFewer: "Show fewer",
    manageSections: "Manage sections",
    aiNeedsSetup: "Set up",
  },

  // AI analysis (v0.3)
  aiAnalysis: {
    title: "Soma AI",
    description: "Ask about your record or add health data in natural language.",
    stubTitle: "AI is turned off",
    stubDescription: "Add an API key in Settings to enable AI analysis.",
    openSettings: "Open settings",
    empty:
      "Ask about your record, or tell Soma what to add, correct or remove — every change is shown for review before it is saved.",
    starter1: "What do my latest lab results say?",
    starter2: "Which of my markers are out of range, and why does it matter?",
    starter3: "Are there any interactions between my medications?",
    placeholder: "Ask about your health…",
    inputHint:
      "Enter to send, Shift+Enter for a new line, ↑ to edit your last message. Not medical advice.",
    attachDocument: "Import a health document",
    importDocument: "Import",
    starterLog: "Log my weight: 72.4 kg today",
    starterFix: "I got a flu shot yesterday — add it to my vaccines",
    writing: "Writing…",
    editMessage: "Edit message",
    editing: "Editing your last message — sending replaces it and its answer.",
    editBlocked: "Changes from this message are saved. Undo them first to edit it.",
    model: "Model for the next answers",
    modelChanged: "Model switched to {{model}}",
    dropTitle: "Drop to import",
    dropHint: "PDF or image of a lab report, discharge, prescription or certificate",
    thinking: "Thinking…",
    retry: "Retry",
    stop: "Stop",
    clear: "Clear chat",
    clearConfirmTitle: "Clear this chat?",
    clearConfirmBody:
      "The conversation is archived and the assistant starts fresh. Records already saved to your health record are not affected.",
    jumpToLatest: "Jump to latest",
    regenerate: "Regenerate",
    copied: "Copied",
    viewContext: "What the assistant can see",
    contextExplainer:
      "This safety summary is sent with each question. The assistant retrieves other records only when needed. Names are omitted.",
    copyAnswer: "Copy answer",
    regenerateAnswer: "Regenerate answer",
    regenerateBlocked: "Wait for the current answer or stop it first",
    showEarlier: "Show earlier messages",
    threads: {
      title: "Chats",
      new: "New chat",
      newUntitled: "New chat",
      search: "Search chats",
      noMatches: "No chats match “{{query}}”",
      empty: "Your chats will show up here",
      today: "Today",
      yesterday: "Yesterday",
      lastWeek: "Last 7 days",
      earlier: "Earlier",
      archived: "Archived",
      current: "Current chat",
      menu: "Chat actions",
      rename: "Rename",
      renamePlaceholder: "Chat title",
      archive: "Archive",
      restore: "Restore",
      delete: "Delete",
      archivedToast: "Chat archived",
      restoredToast: "Chat restored",
      deletedToast: "Chat deleted",
      undo: "Undo",
      details: "Chat details",
      recordGone: "no longer exists",
      created: "Started",
      lastActivity: "Last activity",
      messages: { one: "{{n}} message", few: "{{n}} messages", many: "{{n}} messages" },
      model: "Model",
      modelsUsed: "Models used",
      replies: { one: "{{n}} reply", few: "{{n}} replies", many: "{{n}} replies" },
      recordsCited: "Records the assistant relied on",
      recordsChanged: "Records changed from this chat",
      noRecords: "No records yet — they appear once an answer cites one or a change is saved.",
      changesSaved: {
        one: "{{n}} change saved",
        few: "{{n}} changes saved",
        many: "{{n}} changes saved",
      },
      pending: {
        one: "{{n}} draft waiting",
        few: "{{n}} drafts waiting",
        many: "{{n}} drafts waiting",
      },
      toolCalls: {
        one: "{{n}} record lookup",
        few: "{{n}} record lookups",
        many: "{{n}} record lookups",
      },
      records: { one: "{{n}} record", few: "{{n}} records", many: "{{n}} records" },
      hits: { one: "cited once", few: "cited {{n}} times", many: "cited {{n}} times" },
      switchBlocked: "Wait for the answer or stop it before switching chats",
      showPanel: "Show chats",
      hidePanel: "Hide chats",
      listError: "Couldn't load your chats.",
      retry: "Try again",
    },
    tools: {
      used: { one: "Used {{n}} tool", few: "Used {{n}} tools", many: "Used {{n}} tools" },
      failedCount: "{{n}} failed",
      arguments: "Arguments",
      result: "Result",
      found: "{{n}} found",
      drafted: "{{n}} change(s) drafted",
      name: {
        get_safety_context: "Safety summary",
        search_records: "Search records",
        get_record: "Open record",
        list_records: "List records",
        get_medication_history: "Medication history",
        get_diagnosis_history: "Diagnosis history",
        get_health_overview: "Health overview",
        get_changes_since: "Changes since",
        get_vaccination_status: "Vaccination status",
        get_biomarker_trend: "Biomarker trend",
        get_symptom_trend: "Symptom trend",
        get_vitals_trend: "Vitals trend",
        get_health_notes: "Health notes",
        get_lifestyle_log: "Lifestyle log",
        draft_health_changes: "Draft changes",
      },
    },
    changes: {
      reverted: "Undone — the record is back as it was",
      revertedToast: "Changes undone",
      undo: "Undo",
      undoing: "Undoing…",
      undoHint: "Put the record back exactly as it was before saving",
      undoBlocked: "Deleting this record also removed its linked data, so it can't be undone",
      saved: "Saved to your health record",
      itemCount: "{{count}} record(s)",
      showDetails: "Details",
      hideDetails: "Hide",
      discarded: "Draft discarded",
      review: "Nothing is saved until you review and confirm",
      saving: "Saving…",
      save: "Save selected ({{count}})",
      discard: "Discard draft",
      blocked: "Exclude blocked items or clarify the missing information in chat.",
      matches: "Existing matches",
      openRecord: "Open record",
      risk: {
        standard: "Standard",
        elevated: "Health record",
        destructive: "Destructive",
      },
      operation: {
        create: "Add",
        update: "Update",
        end: "End",
        merge: "Merge",
        delete: "Delete",
      },
      field: {
        activityLevel: "Activity level",
        administeredBy: "Administered by",
        alcohol: "Alcohol",
        allergen: "Allergen",
        armSide: "Arm",
        asNeeded: "As needed",
        batchNumber: "Batch number",
        birthDate: "Date of birth",
        bloodType: "Blood type",
        bodyArea: "Body area",
        category: "Category",
        citizenship: "Citizenship",
        city: "City",
        clinic: "Clinic",
        country: "Country",
        date: "Date",
        datePrecision: "Date precision",
        dateRaw: "Date as written",
        diastolic: "Diastolic",
        doctorName: "Doctor",
        doseAmount: "Dose",
        doseNumber: "Dose number",
        doseUnit: "Dose unit",
        effectiveDate: "Effective date",
        emergencyNotes: "Emergency notes",
        endDate: "End date",
        energyLevel: "Energy level",
        ethnicity: "Ethnicity",
        expiresAt: "Expires",
        fields: "Fields",
        findings: "Findings",
        frequency: "Frequency",
        heartRateBpm: "Heart rate",
        heightCm: "Height",
        icdCode: "ICD code",
        intervalMonths: "Interval (months)",
        items: "Items",
        label: "Label",
        languages: "Languages",
        lastTestedDate: "Last tested",
        manufacturer: "Manufacturer",
        medicationType: "Medication type",
        modalityType: "Modality",
        name: "Name",
        notes: "Notes",
        onsetDate: "Onset",
        originalText: "Original text",
        position: "Position",
        pregnancyStatus: "Pregnancy status",
        purpose: "Purpose",
        radiologistName: "Radiologist",
        reaction: "Reaction",
        reason: "Reason",
        resolvedDate: "Resolved",
        restingHeartRate: "Resting heart rate",
        rhFactor: "Rh factor",
        scheduleNotes: "Schedule notes",
        severity: "Severity",
        sex: "Sex",
        sleepHours: "Sleep (hours)",
        sleepQuality: "Sleep quality",
        smoking: "Smoking",
        specialty: "Specialty",
        startDate: "Start date",
        status: "Status",
        steps: "Steps",
        stressLevel: "Stress level",
        summary: "Summary",
        symptomName: "Symptom",
        systolic: "Systolic",
        tags: "Tags",
        taken: "Taken",
        time: "Time",
        times: "Times",
        title: "Title",
        trainingIntensity: "Training intensity",
        trainingMinutes: "Training (minutes)",
        vaccineName: "Vaccine",
        weightKg: "Weight",
        text: "Text",
        value: "Value",
        unit: "Unit",
      },
      entity: {
        medication: "Medication",
        medication_intake: "Medication intake",
        diagnosis: "Diagnosis",
        allergy: "Allergy",
        symptom: "Symptom",
        weight: "Weight",
        blood_pressure: "Blood pressure",
        lifestyle: "Lifestyle",
        health_note: "Health note",
        visit: "Visit",
        imaging: "Imaging",
        vaccine: "Vaccine",
        retest_schedule: "Retest reminder",
        lab_panel: "Lab panel",
        profile: "Profile",
      },
    },
  },
  aiInterpretation: {
    title: "AI interpretation",
    prompt: "Get a plain-language read on this trend, accounting for your medications and ranges.",
    button: "Interpret trend",
    loading: "Analyzing…",
    retry: "Retry",
    regenerate: "Regenerate",
    cached: "Saved from your last run",
    errorAuth: "API key was rejected. Check your AI settings.",
    errorGeneric: "Couldn't get a response. Please try again.",
  },

  // Medication adherence log
  adherence: {
    title: "Adherence",
    markTaken: "Mark taken today",
    markSkipped: "Skipped today",
    loggedToday: "Logged for today",
    taken: "Taken",
    skipped: "Skipped",
    streak: "{{count}}-day streak",
    windowSummary: "{{pct}}% over the last {{days}} days",
    noLogs: "No intake logged yet.",
    delete: "Delete entry",
  },

  // Theme
  theme: {
    lightMode: "Light mode",
    darkMode: "Dark mode",
    toggleTheme: "Toggle theme",
  },

  // Common actions
  dialog: {
    discardTitle: "Discard changes?",
    discardBody: "You have unsaved changes. Closing now will lose them.",
    discard: "Discard",
    keepEditing: "Keep editing",
  },
  errors: {
    pageTitle: "This page couldn't load",
    pageBody:
      "Something went wrong while loading your data. The error was written to the log file (Settings → Open logs).",
    retry: "Retry",
    actionFailed: "That action couldn't be completed. Please try again.",
    prescriptionHasMedications:
      "The prescription was not deleted: medications are still linked to it. Confirm detaching them and try again.",
  },
  common: {
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
    edit: "Edit",
    add: "Add",
    back: "Back",
    continue: "Continue",
    skipForNow: "Skip for now",
    dismiss: "Dismiss",
    export: "Export",
    import: "Import",
    remove: "Remove",
    close: "Close",
    copy: "Copy",
    select: "Select",
    undo: "Undo",
    kg: "kg",
    resume: "Resume",
    expand: "Expand",
    collapse: "Collapse",
    selectModel: "Select model…",
    noMatches: "No matches",
    useCustomValue: 'Use "{{value}}"',
    search: "Search…",
    saveChanges: "Save changes",
    addVisit: "Add visit",
    validation: {
      endBeforeStart: "The end date can't be before the start date.",
      resolvedBeforeStart: "The resolved date can't be before the diagnosis date.",
      expiryBeforeDose: "The expiry date can't be before the date given.",
      futureBirthDate: "Birth date can't be in the future.",
      bpOrder: "Systolic should be higher than diastolic — check the values.",
    },
  },

  // Common field labels
  poweredBy: {
    prefix: "Powered by",
  },

  placeholders: {
    diagnosisName: "e.g. Subclinical hypothyroidism",
    specialty: "endocrinologist…",
    drugExample: "e.g. Vitamin D3",
    doseUnit: "IU",
    frequency: "daily",
    prescriptionNotes: "e.g. for 3 months, retest 25-OH after",
    labName: "e.g. Invitro",
    allergen: "e.g. Penicillin, Peanuts",
    reaction: "e.g. Hives, swelling, anaphylaxis",
    notes: "Additional notes",
    vaccineName: "e.g. COVID-19, Influenza",
    manufacturer: "e.g. Pfizer",
    lotNumber: "e.g. EK5730",
    country: "e.g. Germany",
    clinic: "e.g. City clinic",
    medicationName: "e.g. Magnesium glycinate",
    medicationDoseUnit: "mg / IU / g",
    schedule: "with food, before sleep, 5 on / 2 off…",
    purpose: "sleep quality, ferritin…",
  },

  fields: {
    date: "Date",
    name: "Name",
    city: "City",
    country: "Country",
    type: "Type",
    sampleTypes: "Sample types",
    cost: "Cost",
    costHint: "What you paid for the whole check-up (USD).",
    notes: "Notes",
    unit: "Unit",
    value: "Value",
  },

  // Common categories
  categories: {
    custom: "Custom",
  },

  // Common status options
  status: {
    active: "Active",
    remission: "Remission",
    resolved: "Resolved",
  },

  // Common type options
  types: {
    blood: "Blood",
    urine: "Urine",
    stool: "Stool",
    other: "Other",
    supplement: "Supplement",
    drug: "Drug",
  },

  // Common frequency options
  frequency: {
    daily: "Daily",
    twiceDaily: "2× daily",
    thriceDaily: "3× daily",
    weekly: "Weekly",
    asNeeded: "As needed",
    custom: "Custom",
  },

  // Toast notifications (success feedback for mutations)
  toasts: {
    added: "Added: {{name}}",
    updated: "Updated: {{name}}",
    deleted: "Deleted: {{name}}",
    saved: "Saved",
    profileSaved: "Profile saved",
    apiKeyRemoved: "API key removed",
    medStopped: "Stopped: {{name}}",
    medResumed: "Resumed: {{name}}",
    dxRemission: "Moved to remission: {{name}}",
    dxResolved: "Marked resolved: {{name}}",
    allergyResolved: "Marked resolved: {{name}}",
    panelSaved: "Lab panel saved",
    importSaved: "Import saved",
    // Second line of an Undo toast: what pressing Undo will NOT bring back.
    undoCaveat: {
      file: "Undo won't bring back the source file.",
      links: "Undo won't reattach its prescriptions.",
      log: "Undo won't bring back the intake log.",
    },
  },

  // Destructive-action confirmations. Every prompt names the row it is about
  // to remove and, when the delete pulls child rows with it, says so.
  confirm: {
    unnamedTarget: "untitled record",
    irreversible: "This cannot be undone.",
    undoHint: "You can undo it from the notification right afterwards.",
    undoPartial:
      "You can undo it from the notification right afterwards — but Undo brings back only part of it:",
    deleteAndDetach: "Delete and detach",
    // What a partial Undo leaves behind. Each line states the loss and what
    // Undo does instead, so the user can weigh it before confirming.
    undoCaveat: {
      file: "The attached file is erased from disk for good; Undo restores the record without it.",
      links:
        "Undo restores the visit and reattaches its diagnoses, symptoms and imaging, but its prescriptions stay detached.",
      log: "The intake history is erased for good; Undo restores the medication with an empty log.",
    },
    period: {
      since: "since {{date}}",
      range: "{{from}} – {{to}}",
    },
    cascade: {
      chatMessage: {
        one: "1 message is deleted with it.",
        few: "{{n}} messages are deleted with it.",
        many: "{{n}} messages are deleted with it.",
      },
      chatDraft: {
        one: "1 unsaved draft of changes is discarded with it.",
        few: "{{n}} unsaved drafts of changes are discarded with it.",
        many: "{{n}} unsaved drafts of changes are discarded with it.",
      },
      medicationLog: {
        one: "1 intake entry is deleted with it.",
        few: "{{n}} intake entries are deleted with it.",
        many: "{{n}} intake entries are deleted with it.",
      },
      labResult: {
        one: "1 biomarker result is deleted with it.",
        few: "{{n}} biomarker results are deleted with it.",
        many: "{{n}} biomarker results are deleted with it.",
      },
      labFinding: {
        one: "1 unrecognised line is deleted with it.",
        few: "{{n}} unrecognised lines are deleted with it.",
        many: "{{n}} unrecognised lines are deleted with it.",
      },
    },
    notes: {
      attachedFile: "The attached source file is removed from disk too.",
      visitLinks:
        "Diagnoses, prescriptions, symptoms and imaging from this visit stay in your records, but lose the link to it.",
      prescriptionDetach: {
        one: "1 medication is tracked from it. It stays in your list but loses the link to this prescription:",
        few: "{{n}} medications are tracked from it. They stay in your list but lose the link to this prescription:",
        many: "{{n}} medications are tracked from it. They stay in your list but lose the link to this prescription:",
      },
      medicationItem: "{{name}} — {{period}}",
      allergyOnEmergencyCard: "It also disappears from the emergency card and drug-safety checks.",
    },
    delete: {
      vaccine: {
        title: "Delete vaccination “{{target}}”?",
        body: "The dose leaves your immunisation history and the vaccine calendar.",
      },
      allergy: {
        title: "Delete allergy “{{target}}”?",
        body: "The allergen stops being checked against your medications.",
      },
      diagnosis: {
        title: "Delete diagnosis “{{target}}”?",
        body: "Its dates, status and notes go with it.",
      },
      medication: {
        title: "Delete medication “{{target}}”?",
        body: "The intake period and everything logged against it are removed.",
      },
      medicationLog: {
        title: "Delete the intake entry of {{target}}?",
        body: "Adherence is recalculated without this day.",
      },
      prescription: {
        title: "Delete prescription “{{target}}”?",
        body: "It disappears from this visit.",
      },
      finding: {
        title: "Delete line “{{target}}”?",
        body: "This unrecognised line leaves the panel.",
      },
      weight: {
        title: "Delete the weight entry of {{target}}?",
        body: "The point disappears from the weight chart.",
      },
      bp: {
        title: "Delete the blood pressure entry of {{target}}?",
        body: "The reading disappears from the chart and from the pressure statistics.",
      },
      symptom: {
        title: "Delete the symptom entry “{{target}}”?",
        body: "The episode leaves the symptom log and its chart.",
      },
      lifestyle: {
        title: "Delete the lifestyle day {{target}}?",
        body: "Sleep, training, stress and energy recorded for that day are lost.",
      },
      note: {
        title: "Delete note “{{target}}”?",
        body: "The text and everything parsed out of it are removed.",
      },
      imaging: {
        title: "Delete imaging record “{{target}}”?",
        body: "The study, its findings and its conclusion are removed.",
      },
      retest: {
        title: "Delete retest reminder “{{target}}”?",
        body: "It stops appearing in notifications.",
      },
      visit: {
        title: "Delete visit {{target}}?",
        body: "The appointment leaves your history.",
      },
      labPanel: {
        title: "Delete panel {{target}}?",
        body: "The panel and everything measured in it are removed.",
      },
      chatThread: {
        title: "Delete chat “{{target}}”?",
        body: "The conversation and what the assistant looked up in it are removed. Records you saved to your health record from this chat stay.",
      },
      apiKey: {
        title: "Remove the API key for {{target}}?",
        body: "The key is deleted from the system keychain and AI features stop working until a new one is saved.",
      },
    },
  },

  // Settings
  settings: {
    sections: {
      title: "Sidebar sections",
      description: "Choose which areas appear in the sidebar.",
    },
    dashboard: {
      title: "Dashboard layout",
      description:
        "Choose which cards appear on your home screen. Hidden cards stay reachable from the sidebar — this only changes the dashboard.",
      widgets: {
        safetyBanner: {
          label: "Critical allergy banner",
          desc: "The red strip warning of severe or life-threatening allergies.",
        },
        verdict: {
          label: "Health verdict",
          desc: 'The "all calm" / "needs attention" summary line.',
        },
        stats: {
          label: "Quick stats",
          desc: "Lab panels, out-of-range count, active meds and last draw.",
        },
        attention: {
          label: "Needs attention",
          desc: "Rolled-up biomarker, diagnosis, medication and vaccine alerts.",
        },
        review: {
          label: "Review queue",
          desc: "Imported lab panels still waiting for you to confirm.",
        },
        changes: {
          label: "Notable changes",
          desc: "What moved since your previous lab panel.",
        },
        activity: {
          label: "Recent activity",
          desc: "Your latest records across labs, meds, diagnoses and more.",
        },
      },
      safetyConfirm: {
        title: "Hide the critical-allergy banner?",
        body: "This banner warns of severe, life-threatening allergies at a glance. It will still appear on your Emergency Card — but it won't show on the dashboard anymore.",
        confirm: "Hide it",
      },
    },
    reset: {
      title: "Reset personalization",
      description:
        "Bring back every sidebar section and dashboard card, unmute all notifications, and restore dismissed reminders and tips. Your health data is not touched.",
      action: "Reset personalization",
      done: "Personalization reset to defaults.",
      confirm: {
        title: "Reset personalization?",
        body: "Sidebar sections, dashboard cards, notification preferences, and dismissed reminders and tips all return to their defaults. This doesn't affect any of your records.",
      },
    },
    appearance: {
      title: "Appearance",
      description: "Language and theme.",
      language: "Language",
      theme: "Theme",
      light: "Light",
      dark: "Dark",
      system: "System",
    },
    updates: {
      title: "Updates",
      description: "Installed version: v{{version}}",
      loadingVersion: "Reading installed version…",
      checking: "Checking GitHub Releases…",
      check: "Check again",
      available: "Soma v{{version}} is available.",
      current: "You're up to date. Latest release: v{{version}}.",
      noReleases: "No published releases yet.",
      error: "Couldn't check GitHub Releases. Check your connection and try again.",
      newVersion: "New version",
      openRelease: "View v{{version}}",
      allReleases: "All releases",
      manual: "Updates are downloaded from GitHub and installed manually.",
    },
    logs: {
      title: "Logs",
      description: "Application log with errors and diagnostics. Rotates at 10 MB.",
      open: "Open logs",
      error: "Could not open the log file.",
    },
    mcp: {
      title: "AI assistant access (MCP)",
      description:
        "Let an AI assistant on this Mac read and update your Soma data through the Model Context Protocol. The server runs locally and reads soma.db directly — nothing leaves your device and no token is needed.",
      intro:
        "Pick your assistant, copy the config into the file shown, and restart the assistant. The Soma tools (labs, medications, trends…) then appear automatically.",
      serverPath: "Server binary",
      notBuilt:
        "The MCP server binary isn't bundled yet. Run `pnpm mcp:sidecar` (dev) or rebuild the app, then reopen this screen.",
      pathLabel: "Path",
      whereToAdd: "Add to",
      cliShortcut: "Or run in a terminal:",
      copy: "Copy",
      copied: "Copied",
      copyPath: "Copy path",
      installAllDetected: "Install for all detected",
      install: "Install",
      update: "Update",
      installed: "Installed",
      reinstall: "Re-install",
      detected: "detected",
      notFound: "not found",
      installedToast: "Written to {{path}} — restart {{client}} to load Soma.",
      installErr: "Couldn't write config: {{msg}}",
      manualShow: "Manual setup (copy config yourself)",
      manualHide: "Hide manual setup",
      writesTitle: "Allow write access",
      writesDesc:
        "Let the assistant add records too (medications, labs, symptoms…), not just read them. Applies to every client below and takes effect after you restart it.",
      readWrite: "read + write",
      readOnly: "read-only",
      writesConfirm: {
        title: "Allow the assistant to write health records?",
        body: "With this on, any assistant connected above can add or change entries in your Soma data — medications, diagnoses, vaccines, journal notes and more — not just read them. Turn it off any time from this screen.",
        confirm: "Enable write access",
      },
    },
    title: "Settings",
    description:
      "AI providers, profile and data export. Everything stays on this device unless you say otherwise.",
    tabs: {
      general: "General",
      ai: "AI",
      profile: "Profile",
      data: "Data",
    },
    dangerZone: "Danger zone",

    // Language section
    language: {
      title: "Language",
      description: "Choose your preferred language",
      english: "English",
      russian: "Русский",
    },

    // Profile section
    profile: {
      title: "Profile",
      description:
        "Used for sex- and age-aware biomarker reference ranges. Single profile for now; multi-profile sharing comes later.",
      saveProfile: "Save profile",
      saved: "Saved ✓",
    },

    // AI Settings
    ai: {
      title: "AI analysis",
      description:
        "Off by default. Bring your own API key — it is stored in the OS keychain, never in the database or config files — or run a model locally with Ollama or LM Studio. Importing documents needs a model that reads images; text-only models still work for chat.",
      provider: "Provider",
      aiDisabled: "AI disabled",
      localProvider: "Runs on this computer",
      model: "Model",
      selectModelFirst: "Select a model first",
      refreshList: "Refresh list",
      showAll: "Show all models ({{count}} hidden)",
      hideOther: "Hide non-chat models",
      listLoading: "Loading the model list…",
      listUpdated: "{{count}} models · updated {{time}}",
      listBuiltIn: "Built-in list.",
      listNeedsKey: "Built-in list — save a key to load every model your account can use.",
      listRefreshToLoad:
        "Built-in list — press Refresh to load every model your account can use (reads the saved key).",
      listTokenNeeded: "{{name}} asks for an API token — save it below, then refresh.",
      listAuth: "The provider rejected the key, so the model list didn't load.",
      listNetwork: "Couldn't load the model list — no connection.",
      listFailed: "Couldn't load the model list (error {{status}}).",
      listUnreachable: "Can't reach {{name}} at {{url}}. Is it running?",
      showingCached: "Showing the last loaded list.",
      showingBuiltIn: "Showing the built-in list.",
      noModelsOllama:
        "Ollama is running but has no models yet. Pull a vision model, e.g. “ollama pull gemma3”.",
      noModelsLmStudio: "LM Studio is running but has no models yet. Download one in LM Studio.",
      noLocalModelsShort: "No models installed",
      groups: {
        current: "Current selection",
        recommended: "Recommended",
        documents: "Reads documents",
        textOnly: "Text only (chat, no import)",
        unknown: "Capabilities unknown",
        other: "Not chat models",
      },
      hint: {
        missing: "not listed",
        deprecated: "deprecated",
        loaded: "loaded",
        free: "free",
        price: "${{price}}/M in",
        photosOnly: "photos only",
      },
      capPhotos: "Reads photos",
      capPdf: "Reads PDF",
      capNoPdf: "No PDF — import photos or screenshots of the pages",
      capTextOnly: "Text only — chat works, document import doesn't",
      capUnknown: "Capabilities unknown — import fails if it can't read images",
      capNotChat: "Not a chat model — it won't work here",
      capTools: "Looks up your records in chat",
      capNoTools: "No tool use — the chat assistant can't look up your records",
      missingWarn:
        "{{provider}} doesn't list this model for your key any more — it may be retired or unavailable. Test it or pick another.",
      deprecatedWarn: "Deprecated — the provider is phasing it out. Pick a newer model.",
      retiresWarn: "Deprecated — the provider retires it on {{date}}. Pick a newer model.",
      endpoint: "Server address",
      endpointReset: "Use default",
      endpointInvalid: "That isn't a valid address, e.g. http://localhost:11434",
      endpointNotLocal:
        "Only servers on this computer are allowed (localhost or 127.0.0.1) — your documents never leave the machine.",
      endpointConnected: "Connected · {{count}} models",
      download: "Download {{name}}",
      tipOllama:
        "To import documents, pull a vision model (gemma3, qwen2.5vl, llama3.2-vision). Soma asks Ollama for a 16k context, enough for a long lab report. Cloud models (“:cloud”) are hidden because they send documents to ollama.com. Local models read photos and screenshots; PDFs aren't supported.",
      tipLmStudio:
        "Start the server in LM Studio (Developer → Start server) and download a vision model to import documents. Soma loads a model with a 16k context when it isn't loaded yet; if you load it yourself, give it 16k or more for long lab reports. Local models read photos and screenshots; PDFs aren't supported.",
      tokenOptionalFor: "{{name}} API token (only if authentication is on)",
      tokenPlaceholder: "API token",
      testConnection: "Test connection",
      connectionWorks: "Connected — the model responded.",
      apiKeyFor: "API key for",
      checking: "checking…",
      notChecked: "not checked yet",
      storedInKeychain: "stored in keychain",
      notSet: "not set",
      saveKey: "Save key",
      testKey: "Test key",
      keyWorks: "Key works — model responded.",
      getApiKey: "Create API key",
      recommendTitle: "Which model should I pick?",
      recommendBody:
        "Best value: Google Gemini (Flash tier — has a free tier and reads PDFs directly). Best accuracy: Anthropic Claude (Sonnet). One key for many models: OpenRouter. Cheapest: DeepSeek (Flash reads photos, not PDFs). Fully offline: Ollama or LM Studio with a vision model — slower, photos only. The list below loads the provider's current models; recommended ones are picked automatically.",
      disclaimer:
        "AI output is never medical advice. Documents you import are sent to the selected provider only when you explicitly run an AI action.",
      disclaimerLocal:
        "AI output is never medical advice. With a local model your documents and questions stay on this computer.",
      aiDisclaimer:
        "AI-generated content. Not medical advice — always consult a qualified clinician.",
    },

    // Backup section
    backup: {
      title: "Cloud backup",
      // Note: BackupCard has its own complex content, leaving basic structure
    },

    // Export section
    export: {
      title: "Data export",
      description:
        "Every record in your health record as JSON or CSV — yours to keep, no lock-in. Attached documents (PDFs, photos) are listed by file name only; to carry them over, use the encrypted backup.",
      exportAll: "Export all (JSON)",
      exportLabs: "Lab results (CSV)",
      exporting: "Exporting…",
      error: "Export failed: {{message}}",
    },
  },

  // Profile form fields
  profile: {
    fields: {
      name: "Name",
      dateOfBirth: "Date of birth",
      biologicalSex: "Biological sex",
      units: "Units",
      height: "Height",
      weight: "Weight",
      bloodGroup: "Blood group",
      rhFactor: "Rh factor",
      ethnicity: "Ethnicity",
      targetWeight: "Target weight",
      activityLevel: "Activity level",
      smoking: "Smoking",
      alcohol: "Alcohol",
      chronicConditions: "Chronic conditions",
    },
    options: {
      male: "Male",
      female: "Female",
      otherIntersex: "Other / intersex",
      metricSystem: "Metric (cm, kg)",
      imperialSystem: "Imperial (ft/in, lb)",
      positiveRh: "Positive (+)",
      negativeRh: "Negative (−)",
      sedentary: "Sedentary",
      lightlyActive: "Lightly active",
      moderatelyActive: "Moderately active",
      active: "Active",
      veryActive: "Very active",
      never: "Never",
      former: "Former",
      current: "Current",
      none: "None",
      occasional: "Occasional",
      moderate: "Moderate",
      heavy: "Heavy",
      bloodO: "O (I)",
      bloodA: "A (II)",
      bloodB: "B (III)",
      bloodAB: "AB (IV)",
    },
    descriptions: {
      sedentary: "Desk work, no regular exercise",
      lightlyActive: "Walks or light exercise 1–2× a week",
      moderatelyActive: "Exercise 2–4× a week",
      active: "Hard training 4–6× a week",
      veryActive: "Daily intense training or physical job",
      smokingFormer: "Quit — affects some ranges for years",
      alcoholOccasional: "A few drinks a month",
      alcoholModerate: "Up to ~7 drinks a week",
    },
    hints: {
      ethnicity: "Affects some reference ranges (e.g. eGFR, blood counts).",
      targetWeight: "Optional goal — shown as a target line on the weight chart in Journal.",
    },
    ethnicity: {
      white: "White / European",
      black: "Black / African",
      eastAsian: "East Asian",
      southAsian: "South Asian",
      southeastAsian: "Southeast Asian",
      centralAsian: "Central Asian",
      mena: "Middle Eastern / North African",
      hispanic: "Hispanic / Latino",
      nativeAmerican: "Native American / Indigenous",
      pacificIslander: "Pacific Islander",
      ashkenaziJewish: "Ashkenazi Jewish",
      caribbean: "Caribbean",
      mixed: "Mixed / multiracial",
      other: "Other",
    },
    placeholders: {
      ft: "ft",
      in: "in",
      cm: "cm",
      lb: "lb",
      kg: "kg",
      ethnicity: "e.g. East Asian, Black, White…",
      optional: "optional",
      chronicConditions: "e.g. Hypothyroidism, Type 2 diabetes… (free text)",
    },
  },

  // Onboarding
  onboarding: {
    welcomeTitle: "Welcome to Soma",
    welcomeDescription:
      "Your health record, on your terms — labs, medications and visits in one private timeline. A minute of setup lets Soma read your results against what's actually normal for someone like you.",
    privacyNote: "Everything you enter stays on this device — no account, no cloud, no tracking.",
    getStarted: "Get started",
    language: "Language",

    aboutYouTitle: "About you",
    aboutYouDescription:
      "Soma uses your sex and age to know which results count as normal for you — that's the only reason these few are required.",

    fineTuningTitle: "Fine-tuning",
    fineTuningDescription:
      "Optional, and worth it: these refine a few reference ranges and help track goals. Skip anything — it's all editable later in Settings.",

    allSetTitle: "You're all set",
    allSetTitleWithName: "You're all set, {{name}}",
    allSetDescription:
      "Your profile is saved locally. Import a lab report, log what you take, and Soma starts connecting the dots.",
    tip: "Tip: overlay any medication on a biomarker chart to see whether what you take actually moves the numbers.",
    openDashboard: "Open dashboard",
    disclaimer:
      "Soma organizes your records — it isn't a medical device and gives no medical advice.",
    restore: "I already have a backup",
    interestsTitle: "What do you want to track?",
    interestsDescription:
      "Pick the areas you care about. The rest stay out of the sidebar — turn them back on anytime in Settings.",
    interestsHint: "Labs, biomarkers and your timeline are always on.",
    groups: {
      meds: { label: "Medications & supplements", desc: "Doses, schedules, intake periods" },
      conditions: { label: "Visits & diagnoses", desc: "Doctor visits, diagnoses, prescriptions" },
      allergies: { label: "Allergies & emergency", desc: "Allergy records and emergency card" },
      vaccines: { label: "Vaccines", desc: "Records, series and travel guidance" },
      imaging: { label: "Imaging", desc: "X-ray, CT, MRI, ultrasound reports" },
      vitals: { label: "Journal & lifestyle", desc: "Weight, blood pressure, sleep, stress" },
      ai: { label: "Soma AI & import", desc: "Chat and photo/PDF import" },
    },
  },

  gettingStarted: {
    title: "Get started",
    description: "A few steps to make Soma useful.",
    importLab: "Import or add your first lab report",
    addMed: "Add a medication or supplement",
    enableAi: "Turn on AI import & assistant (optional)",
    cta: "Open",
    skip: "Skip setup",
  },

  hints: {
    overlayTitle: "Tip: overlay medications on the chart",
    overlayBody:
      "Toggle any medication below to see its intake period as a band over the trend — spot whether what you take actually moves the marker.",
  },

  // Page headers (will be used by PageHeader component)
  pages: {
    dashboard: {
      title: "Dashboard",
      description: "Your health at a glance — local, private, yours.",
    },
    timeline: {
      title: "Timeline",
      description: "All health events in chronological order",
    },
    biomarkers: {
      title: "Biomarkers",
      description: "Track lab values over time",
    },
    labs: {
      title: "Lab results",
      description: "Import and manage laboratory reports",
    },
    medications: {
      title: "Medications",
      description: "What you take and when",
    },
    visits: {
      title: "Medical visits",
      description: "Doctor appointments and consultations",
    },
    diagnoses: {
      title: "Diagnoses",
      description: "Medical conditions and diagnoses",
    },
  },

  // Loading states
  loading: {
    openingDatabase: "Opening local database…",
  },

  // Error states
  error: {
    databaseFailed: "Failed to open the local database",
  },

  // Lab comparison (two panels side by side)
  labCompare: {
    title: "Compare lab dates",
    description: "See two panels side by side and what changed between them.",
    button: "Compare",
    swap: "Swap panels",
    latest: "Compare the latest two panels",
    shared: "In both panels",
    all: "All markers",
    noShared: "These panels have no markers in common",
    panelA: "First panel",
    panelB: "Second panel",
    selectPrompt: "Pick two lab panels to compare.",
    samePanel: "Pick two different panels.",
    needTwoPanels: "Comparison requires two panels with numeric results.",
    columns: {
      biomarker: "Biomarker",
      change: "Change",
      status: "Status",
    },
  },

  // Labs page
  labs: {
    removeSelection: "Remove {{panel}} from comparison",
    notEvaluatedCount: "Not evaluated · {{count}}",
    search: "Search by marker, lab, city or date…",
    select: "Select {{panel}} for comparison",
    pickSecond: "Select one more panel",
    status: "Status",
    flagged: "{{count}} out of range",
    filters: {
      all: "All",
      review: "To review",
      flagged: "Out of range",
      unevaluated: "Not evaluated",
    },
    findingsName: "Finding",
    findingsLatest: "Latest result",
    findingsReport: "Report",
    findingsSearch: "Search findings by name…",
    findingsClearSearch: "Clear search",
    findingsByName: "Name: A–Z",
    findingsByDate: "Most recent first",
    findingsCount: "{{count}} of {{total}} findings",
    findingsHistory: "Earlier results ({{count}})",
    findingsOpenReport: "Open {{name}} in the report from {{date}}",
    title: "Lab results",
    description: "Search reports, review imports and compare readings over time.",
    aiImport: "AI import",
    newPanel: "New panel",
    emptyTitle: "No lab panels yet",
    emptyDescription: "Enter results manually or import a PDF/photo of a lab report with AI.",
    addFirstPanel: "Add first panel",
    findingsTitle: "Additional findings",
    findingsDescription:
      "Latest result for each finding. Expand earlier results to compare reports, or open a report by its date.",
    tableColumns: {
      date: "Date",
      lab: "Lab",
      location: "Location",
      type: "Type",
      results: "Results",
      outOfRange: "Out of range",
      source: "Source",
      finding: "Finding / source label",
    },
    importSource: {
      mcp: "MCP",
      ai: "AI",
      manual: "manual",
    },
  },

  // Timeline page
  timeline: {
    title: "Timeline",
    description: "Your labs against medications, weight and vitals — one configurable time scale.",
    layersTitle: "Layers",
    shiftHint:
      "Highlighted lab dots mark panels where a biomarker shifted strongly vs the previous one.",
    shiftCount: "{{count}} notable change(s) vs previous",
    medsMore: "+{{count}} more medications",
    medsLess: "Show fewer medications",
    scrollHint: "Scroll horizontally to explore the full history.",
    scrollAreaLabel: "Scrollable health timeline",
    legend: {
      title: "Legend",
      outOfRange: "Lab out of range",
      shiftWatch: "Notable shift",
      shiftAlert: "Out of range / critical shift",
      bpNormal: "BP normal",
      bpStage1: "BP elevated",
      bpStage2: "BP stage 2",
      bpCrisis: "BP crisis",
      today: "Today",
    },
    layers: {
      lab_panel: "Labs",
      medication: "Medications",
      weight: "Weight",
      bp: "Blood pressure",
      symptom: "Symptoms",
      visit: "Visits",
      diagnosis: "Diagnoses",
      vaccine: "Vaccines",
      allergy: "Allergies",
      imaging: "Imaging",
      health_note: "Health note",
    },
    ranges: {
      sixMonths: "6M",
      oneYear: "1Y",
      twoYears: "2Y",
      all: "All",
    },
    emptyTitle: "Timeline is empty",
    emptyDescription: "Events appear here as you add labs, medications, visits and diagnoses.",
    allEvents: "All events",
    eventKinds: {
      labs: "labs",
      medication: "medication",
      diagnosis: "diagnosis",
      visit: "visit",
      allergy: "allergy",
      vaccine: "vaccine",
      symptom: "symptom",
      imaging: "imaging",
    },
    outOfRange: "out of range",
    now: "now",
    symptomThreshold: "{{count}} minor symptom entries (severity < 6) hidden.",
    showAllSymptoms: "Show all",
    hideMinorSymptoms: "Hide minor symptoms",
  },

  // Lab panel detail page
  labPanelDetail: {
    resultsCount: "Results {{count}}",
    findingsCount: "Findings {{count}}",
    backToLabs: "Lab results",
    aiImported: "AI imported",
    allInRange: "all in range",
    outOfRange: "out of range",
    deletePanel: "Delete panel",
    deletedToast: "Panel deleted.",
    findingsTitle: "Additional findings",
    findingsDescription:
      "Results saved without a biomarker (unmapped or qualitative). Editable, not trended.",
    editFindingTitle: "Edit finding",
    editResultTitle: "Edit result",
    editResultDescription:
      'Correct the measured value or its unit. Normalization and range flags are recalculated; an unrecognized unit keeps the value raw and unflagged. Keep the operator for a threshold result: "<0.5", ">90".',
    resultUpdatedToast: "Result updated.",
    thresholdHint:
      "Threshold result: the lab reported only that the value is past this bound, not an exact measurement.",
    labRange: "lab",
    labRangeHint: "Reference range as printed by the lab. Flags use Soma's range.",
    printedAs: "printed",
    addResult: "Add result",
    addResultTitle: "Add result",
    addResultDescription:
      'Add a value the import missed. It is normalized and flagged like any other result. Keep the operator for a threshold: "<0.5".',
    resultAddedToast: "Result added.",
    duplicateResult:
      "This panel already has a result for that biomarker. Edit that row instead, or pick another biomarker.",
    addFinding: "Add finding",
    addFindingTitle: "Add finding",
    addFindingDescription:
      "A result without a biomarker: a qualitative reading, a titre, or a marker you don't track.",
    findingAddedToast: "Finding added.",
    findingLabel: "Name as printed",
    labRangeField: "Lab reference range (optional)",
    reviewMappings: "Review mappings",
    recheck: "re-check",
    editPanel: "Edit panel",
    editPanelTitle: "Edit panel",
    editPanelDescription:
      "Correct the date, lab and context of this panel. Results stay as they are.",
    panelUpdatedToast: "Panel updated.",
    panelNotFound: "Panel not found",
    noResults: "No numeric results in this panel.",
    findingsOnly: "This panel holds only non-numeric findings — nothing is trended.",
    tableColumns: {
      biomarker: "Biomarker",
      value: "Value",
      change: "Δ since previous",
      normalized: "Normalized",
      reference: "Reference",
      status: "Status",
      sourceLabel: "Source label",
    },
  },

  // Cross-panel correlation ("what changed since last time")
  insights: {
    expand: "Show all changes · {{count}}",
    collapse: "Collapse",
    title: "Notable changes",
    sinceLast: "Compared with your previous results for each biomarker.",
    dashboardTitle: "What changed",
    dashboardSince: "Notable shifts in your latest panel ({{date}}) vs the time before.",
    baseline:
      "First reading for these biomarkers — future imports will be compared against this baseline.",
    allStable: "No notable changes since last time — values held steady.",
    since: "since {{date}}",
    threshold: "A threshold gives only a bound, so the change cannot be calculated.",
    thresholdShort: "threshold",
    unitChanged: "The units differ or could not be converted.",
    unitChangedShort: "units",
    howTitle: "How is this decided?",
    howBody:
      "A change is flagged when it crosses the reference range, reaches a critical level, moves more than ~40% of the range width, or changes by ~50%+ relative to last time. Green means it moved toward the healthy direction; red means away from it.",
    trajectory: {
      improved: "improved",
      worsened: "worsened",
      neutral: "changed",
    },
    reason: {
      became_out_of_range: "moved out of range",
      worsened_critical: "reached a critical level",
      back_in_range: "back in range",
      large_move: "changed sharply",
      moved_within_range: "shifted (still in range)",
    },
  },

  // Biomarkers page
  biomarkers: {
    title: "Biomarkers",
    description:
      "Reference dictionary with norm and optimal ranges. Click a biomarker to see its trend.",
    customBiomarker: "Custom biomarker",
    searchPlaceholder: "Search by name or alias…",
    withDataOnly: "With data only",
    emptySearchTitle: "Nothing matches",
    emptySearchDescription: "Try another search term.",
    custom: "custom",
    noData: "No data",
    optimal: "optimal",
    inRange: "in range",
    createDialog: {
      title: "New custom biomarker",
      description: "For analytes not in the built-in dictionary.",
      nameLabel: "Name",
      namePlaceholder: "e.g. Omega-3 Index",
      categoryLabel: "Category",
      unitLabel: "Unit",
      unitPlaceholder: "e.g. %",
      refLowLabel: "Ref. low",
      refHighLabel: "Ref. high",
      noRangeWarning:
        "Without a reference range this biomarker will never be flagged out of range.",
      directionLabel: "Direction",
      directionOptions: {
        range: "In range",
        higherBetter: "Higher better",
        lowerBetter: "Lower better",
      },
      aliasesLabel: "Aliases (comma-separated, any language)",
      aliasesPlaceholder: "synonym 1, синоним 2",
      create: "Create",
    },
    editDialog: {
      action: "Edit ranges",
      title: "Edit dictionary entry",
      refLowLabel: "Ref. low",
      refHighLabel: "Ref. high",
      optimalLowLabel: "Optimal low",
      optimalHighLabel: "Optimal high",
      aliasesLabel: "Aliases (comma- or newline-separated, any language)",
      aliasesPlaceholder: "synonym 1, синоним 2",
      refOrderError: "Reference low can't be higher than reference high.",
      optimalOrderError: "Optimal low can't be higher than optimal high.",
    },
  },

  // Medications page
  medications: {
    title: "Medications & supplements",
    description:
      "What you take, in what dose, and since when — overlayable on any biomarker trend.",
    emptyTitle: "Nothing tracked yet",
    emptyDescription:
      "Add drugs and supplements with doses and periods to correlate them with your labs.",
    addFirst: "Add first item",
    currentlyTaking: "Currently taking",
    past: "Past",
    timeline: {
      title: "Intake timeline",
      now: "now",
    },
    addDialog: {
      titleAdd: "Add medication or supplement",
      titleEdit: "Edit medication",
    },
    doseUnits: {
      drops: "drops",
      tablets: "tablets",
      capsules: "capsules",
      sprays: "sprays",
    },
    fields: {
      dose: "Dose",
      frequency: "Frequency",
      scheduleNotesOptional: "Schedule notes (optional)",
      startDate: "Start date",
      endDateOptional: "End date (empty = ongoing)",
      purposeOptional: "Purpose (optional)",
    },
    actions: {
      stopToday: "Stop today",
      resume: "Resume",
    },
  },

  // Visits page
  visits: {
    title: "Doctor visits",
    description: "Consultations across clinics, cities and countries.",
    emptyTitle: "No visits yet",
    emptyDescription: "Log doctor consultations with diagnoses and prescriptions.",
    addFirst: "Add first visit",
    addDialog: {
      titleAdd: "New doctor visit",
      titleEdit: "Edit visit",
    },
    fields: {
      doctor: "Doctor",
      specialty: "Specialty",
      clinic: "Clinic",
      location: "Location",
    },
  },

  // Diagnoses page
  diagnoses: {
    title: "Diagnoses",
    description: "Active conditions and resolved history.",
    emptyTitle: "No diagnoses recorded",
    emptyDescription: "Track conditions with status: active, in remission or resolved.",
    addFirst: "Add first diagnosis",
    timeline: {
      title: "Condition timeline",
    },
    addDialog: {
      titleAdd: "Add diagnosis",
      titleEdit: "Edit diagnosis",
    },
    fields: {
      diagnosis: "Diagnosis",
      icd: "ICD",
      icdCodeOptional: "ICD code (optional)",
      status: "Status",
      notesOptional: "Notes (optional)",
      resolvedDate: "Resolved date",
    },
    sections: {
      active: "Active",
      remission: "Remission",
      resolved: "Resolved",
    },
    actions: {
      moveToRemission: "Move to remission",
      resolve: "Resolve",
      confirmResolve: "Confirm",
    },
  },

  // Allergies page
  allergies: {
    title: "Allergies",
    description: "Drug, food and environmental allergies with severity and reaction.",
    emptyTitle: "No allergies recorded",
    emptyDescription: "Track allergic reactions and intolerances.",
    addFirst: "Add first allergy",
    addDialog: {
      titleAdd: "Add allergy",
      titleEdit: "Edit allergy",
    },
    fields: {
      allergen: "Allergen",
      category: "Category",
      severity: "Severity",
      status: "Status",
      onsetDateOptional: "Onset date (optional)",
      reactionOptional: "Reaction (optional)",
      notesOptional: "Notes (optional)",
    },
    sections: {
      active: "Active",
      resolved: "Resolved",
    },
    actions: {
      resolve: "Resolve",
    },
    deleteAnaphylacticTooltip: "Anaphylactic allergy cannot be deleted — resolve it first.",
    drugGuardWarning: "⚠ {{allergen}} — you have a {{severity}} allergy",
  },

  // Health notes (free-form record entries, incl. ones the assistant saved)
  healthNotes: {
    title: "Health notes",
    description:
      "Free-form context that doesn't fit a structured record — yours and the ones you saved from the assistant.",
    emptyTitle: "No notes yet",
    emptyDescription:
      "Family history, a concern, a symptom pattern, a treatment story — anything that has no form to fill in. Soma AI saves notes here too.",
    addFirst: "Add the first note",
    searchPlaceholder: "Search notes…",
    noMatchesTitle: "Nothing matches",
    noMatchesDescription: "Try a different category or search term.",
    noDate: "No date",
    showOriginal: "Show original text",
    hideOriginal: "Hide original text",
    dialog: {
      titleAdd: "Add note",
      titleEdit: "Edit note",
    },
    fields: {
      category: "Category",
      titleOptional: "Title (optional)",
      text: "Note",
      summaryOptional: "Summary (optional)",
      dateOptional: "Date (optional)",
      datePrecision: "Date precision",
      dateRawOptional: "Date as stated (optional)",
      tagsOptional: "Tags (optional, comma-separated)",
    },
    placeholders: {
      title: "e.g. Family history — autoimmune",
      text: "Write it in your own words",
      summary: "One line a doctor could skim",
      dateRaw: "e.g. last spring, in childhood",
      tags: "e.g. family, thyroid",
    },
  },

  // Health note category options
  healthNoteCategory: {
    general: "General",
    concern: "Concern",
    symptom_pattern: "Symptom pattern",
    treatment: "Treatment",
    history: "History",
    other: "Other",
  },
  healthNoteCategoryDescription: {
    general: "Context that fits nowhere else",
    concern: "Something that worries you",
    symptom_pattern: "A pattern over time, not a single event",
    treatment: "A therapy, procedure or its outcome",
    history: "Personal or family medical history",
    other: "Anything else worth keeping",
  },

  // How precisely a date is known
  datePrecision: {
    day: "Exact day",
    month: "Month",
    year: "Year",
    approximate: "Approximate",
    range: "Range",
    unknown: "Unknown",
  },

  // Allergy category options
  allergyCategory: {
    drug: "Drug",
    food: "Food",
    environmental: "Environmental",
    other: "Other",
  },

  // Allergy severity options
  allergySeverity: {
    mild: "Mild",
    moderate: "Moderate",
    severe: "Severe",
    anaphylactic: "Anaphylactic",
  },

  allergySeverityDescription: {
    mild: "Discomfort, no treatment needed",
    moderate: "Needs antihistamines or treatment",
    severe: "Strong systemic reaction",
    anaphylactic: "Life-threatening — emergency epinephrine",
  },

  // Vaccines page
  vaccines: {
    title: "Vaccines",
    description: "Immunisation history with doses, batches and expiry dates.",
    emptyTitle: "No vaccines recorded",
    emptyDescription: "Log your immunisation history.",
    addFirst: "Add first vaccine",
    addDialog: {
      titleAdd: "Add vaccine record",
      titleEdit: "Edit vaccine record",
    },
    fields: {
      vaccineName: "Vaccine name",
      date: "Date",
      doseNumber: "Dose #",
      manufacturer: "Manufacturer",
      batchNumber: "Batch #",
      expiresOptional: "Expires (optional)",
      country: "Country",
      administeredByOptional: "Administered by (optional)",
      notesOptional: "Notes (optional)",
    },
    table: {
      date: "Date",
      dose: "Dose #",
      manufacturerBatch: "Manufacturer / Batch",
      country: "Country",
      administeredBy: "Administered by",
      expires: "Expires",
    },
    expired: "Expired",
    superseded: "Renewed",
    supersededHint: "A later dose replaced this one",
    reminders: {
      hide: "Hide reminder",
      hideHint:
        "Hide this reminder everywhere — page, dashboard, bell and assistant. It comes back if a new dose lapses.",
      hiddenCount: "Hidden reminders: {{count}}",
      show: "Show again",
      hidden: "Hidden",
      hiddenToast: "Reminder hidden",
    },
    expiry: {
      lifetime: "Lifetime validity — no expiry (WHO).",
      suggest: "Suggested validity: {{date}} — tap to use",
    },
    recordsTitle: "Recorded vaccines",
    timeline: {
      title: "Vaccination timeline",
    },
    calendar: {
      title: "Vaccine calendar",
      subtitle: "WHO reference schedule",
      description:
        "Antigen-based and country-independent. National schedules differ — this is a WHO reference baseline, not medical advice.",
      addBirthDate:
        "Add your date of birth in the profile to see personal due / action-needed status.",
      summaryClear: "Nothing needs action right now.",
      actionable: "{{n}} need action",
      due: "{{n}} due",
      doseN: "Dose {{n}}",
      next: "next {{date}}",
      last: "last {{date}}",
      dueSince: "due since {{date}}",
      protects: "Protects against {{disease}}",
      status: {
        done: "Done",
        due: "Due",
        overdue: "Overdue",
        upcoming: "Upcoming",
        contextual: "As needed",
        not_recorded: "Not recorded",
      },
      tiers: {
        universal: "Childhood series",
        special: "Common additional",
        regional: "Regional",
        risk: "Risk groups & travel",
      },
      tierBlurbs: {
        universal:
          "Usually completed in childhood. Mark or import these if you had them — unrecorded ones are not overdue.",
        special: "Often added depending on the country and your history.",
        regional: "Travel-relevant — informational, depends on where you go.",
        risk: "Travel-relevant — informational, depends on destination and exposure.",
      },
    },
  },

  // OS keychain availability (API keys + backup passphrase)
  keychain: {
    unavailableTitle: "OS keychain unavailable",
    unavailableLinux:
      "Soma keeps API keys and your backup passphrase in the Linux Secret Service, so nothing sensitive is written to disk in the open. No keyring service is responding right now. Install and start one (e.g. gnome-keyring or KWallet), then re-check — everything else in Soma keeps working without it.",
    unavailableGeneric:
      "Soma couldn't reach your OS keychain ({{backend}}). Make sure it's available, then re-check.",
    recheck: "Re-check",
    saveFailed: "Couldn't save to the OS keychain. See the notice above, then re-check.",
  },

  // Backup card
  backup: {
    title: "Backups",
    description:
      "Encrypted snapshots of your database, saved into a folder your cloud client (iCloud Drive, Google Drive, Dropbox, OneDrive) already syncs. Soma never uploads anything itself and stores only encrypted .somabk files there — your live data never leaves this device.",
    setupBackups: "Set up backups",
    disable: "Disable",
    backupNow: "Back up now",
    backingUp: "Backing up…",
    restoreFromBackup: "Restore from backup…",
    destination: "Destination",
    frequency: "Frequency",
    lastBackup: "Last backup",
    noBackupYet: "No backup has run yet.",
    rotationNote: "Old snapshots are rotated automatically (newest 12 are kept).",
    lastAttemptFailed: "Last attempt failed",
    disableNote:
      "Disabling only stops future backups — existing snapshots and your passphrase are kept, so you can re-enable any time.",

    // Setup wizard
    setupStep: "Set up backups · step {{step}} of 3",
    step1Description: "Where should encrypted snapshots be saved?",
    step2Description: "Protect your backups with a passphrase.",
    step3Description: "How often should Soma back up?",

    // Step 1 - destination
    macosOnly: "macOS only",
    notFoundOnComputer: "Not found on this computer",
    detected: "Detected",
    chooseManually: "Choose a folder manually…",
    customWarning:
      "This folder is not one of the detected cloud folders. Backups saved here will only reach a cloud if something on this computer syncs this folder.",
    folderNotExist: "That folder does not exist.",
    folderNotWritable: "Soma cannot write into that folder — pick another one.",
    subfolderNote:
      "A Soma Backups subfolder is created inside, with a README explaining the files. Only encrypted snapshots go there — never your live data.",

    // Step 2 - passphrase
    passphraseTitle:
      "This passphrase encrypts every backup. It is stored only in this device's keychain.",
    passphraseWarning:
      "If you lose this device and the passphrase, your backups cannot be recovered — by anyone. Save it in your password manager now.",
    passphraseLabel: "Passphrase (min 8 characters)",
    passphraseRepeat: "Repeat passphrase",
    passphraseSaved: "I saved the passphrase somewhere safe",
    passphraseMinLength: "Use at least 8 characters.",
    passphraseMismatch: "Passphrases don't match.",

    // Step 3 - frequency
    backupFrequency: "Backup frequency",
    destinationSummary: "Destination:",
    catchupNote:
      "Soma also checks on every launch and catches up if a backup was missed. The newest 12 snapshots are kept; older ones are deleted automatically.",
    enableAndBackup: "Enable & back up now",

    // Restore dialog
    restoreTitle: "Restore from backup",
    restorePickDescription: "Pick a .somabk file and enter the passphrase it was encrypted with.",
    restoreReviewDescription: "Review the backup before replacing your data.",
    chooseBackupFile: "Choose backup file…",
    passphrase: "Passphrase",
    decryptedSize: "Decrypted size:",
    fileDate: "file date:",
    schema: "schema",
    appHas: "app has",
    newerVersionError:
      "This backup was made by a newer version of Soma. Update the app first, then restore.",
    olderSchemaNote:
      "The backup uses an older schema — it will be migrated automatically after the restart.",
    replaceWarningTitle: "This replaces your current database and restarts the app.",
    replaceWarningDescription:
      "A timestamped safety copy of the current database is kept next to it, so this can be undone manually if needed.",
    replaceAndRestart: "Replace data & restart",

    // Native dialogs
    chooseFolderDialogTitle: "Choose a backup folder",
    chooseBackupDialogTitle: "Choose a Soma backup",
    somaBackupFilter: "Soma backup",
  },

  // LabPanelNew page
  labPanelNew: {
    title: "New lab panel",
    description: "Manual entry of a lab draw.",
    selectBiomarker: "Select biomarker…",
    addRow: "Add row",
    savePanelSingular: "Save panel ({{count}} result)",
    savePanelPlural: "Save panel ({{count}} results)",
    panelTitle: "Panel",
    resultsTitle: "Results",
    fields: {
      labName: "Lab name",
      biomarker: "Biomarker",
      collectionTime: "Draw time",
      fasting: "Fasting",
      cycleDay: "Cycle day",
      notes: "Context / method",
    },
    fasting: { yes: "Fasting", no: "Non-fasting", unknown: "Unknown" },
    notesPlaceholder: "e.g. 2h post-meal, assay method, lab certification",
    removeRow: "Remove row",
    unitGroups: {
      compatible: "Convertible units",
      other: "Other units",
    },
    unitWarning:
      "Unknown conversion to {{unit}} — the value will be saved as entered, without normalization or an out-of-range flag.",
  },

  // BiomarkerDetail page
  biomarkerDetail: {
    biomarkerNotFound: "Biomarker not found",
    emptyTitle: "No results yet",
    emptyDescription: "Add a lab panel containing this biomarker to see the trend.",
    trendTitle: "Trend",
    allResultsTitle: "All results",
    allBiomarkers: "All biomarkers",
    reference: "Reference",
    optimal: "Optimal",
    higherBetter: "higher is better",
    lowerBetter: "lower is better",
    trendDescription:
      "Shaded bands: reference and optimal ranges. Toggle medications below to overlay intake periods and correlate them with shifts.",
  },

  // Trend chart (biomarker line + overlays)
  trendChart: {
    unitsNotRecognized:
      "Units not recognized — values shown in their raw units and not range-checked.",
    pointsHidden:
      "{{count}} point(s) hidden: measured in a unit that does not belong on this scale.",
    outOfRange: "out of range ({{flag}})",
    threshold:
      "Threshold result — drawn hollow at the reported bound; the true value lies beyond it.",
    severityShort: "severity {{value}}/10",
    symptomLegend:
      "Vertical marks are logged symptoms; the number is severity on a 1–10 scale (color = intensity). Hover a mark for details.",
  },

  // "About this marker" reference card
  biomarkerInfo: {
    title: "About this marker",
    summaryLabel: "What it is",
    highLabel: "If elevated",
    lowLabel: "If low",
    affectsLabel: "What it affects",
    disclaimer:
      "Reference information only — not a diagnosis. Causes are possible, not definitive. Rely on your doctor's guidance for interpretation.",
  },

  // ImportWizard page
  importWizard: {
    title: "AI import",
    description:
      "PDF or photo → extracted values → you confirm the mapping → saved. Nothing is written without your review.",
    notMapped: "— not mapped —",
    aiSuggestionBadge: "AI draft",
    saveToFindings: "Save to findings",
    findingsTitle: "Additional findings",
    findingsDescription:
      "Non-numeric results from the report (e.g. “negative”, titres). Saved with the panel as-is — not tracked as biomarkers. Edit or drop rows before saving.",
    swapDuplicateHint: "Use this result instead of the currently kept one",
    aiSuggestionHint:
      "The dialog is pre-filled with an AI-drafted biomarker definition based on the printed label, unit and reference range — verify every field before creating.",
    translatedHint:
      "Matched via the AI's English translation, not the printed label — double-check it's the right biomarker (e.g. LDL vs total cholesterol).",
    savingPanel: "Saving panel…",
    chooseLabReport: "Choose a lab report",
    anyLangHint: "Any language, any lab, any country — scans and photos included.",
    chooseAnother: "Choose another",
    extractResults: "Extract results",
    fileFormats: "PDF, JPG, PNG or WebP",
    fileFormatsNoPdf:
      "JPG, PNG or WebP — the selected {{provider}} model can't read PDFs, so import photos or screenshots of the pages.",
    chooseFile: "Choose file",
    privacyNotice:
      "The selected document is sent in full to your configured AI provider for extraction. Everything else stays on your device.",
    privacyNoticeLocal:
      "The document is read by {{name}} on this computer — nothing is sent over the internet.",
    extractingMapping: "Extracting and mapping…",
    extractingMappingDetail:
      "Phase 1: structured extraction. Phase 2: matching against your biomarker dictionary (exact → alias → fuzzy → AI disambiguation).",
    reviewExtractedResults: "Review extracted results",
    matchColumn: "Match",
    panelDetailsTitle: "Panel details",
    duplicateBadge: "duplicate",
    // Re-import detection: the document looks like something already stored.
    duplicates: {
      title: "Looks like this report is already imported",
      titlePossible: "A similar record already exists",
      likely: "likely duplicate",
      possible: "possible duplicate",
      panelMatch: "Panel from {{date}}, {{lab}} — {{shared}}",
      sharedCount: {
        one: "{{n}} biomarker matches",
        few: "{{n}} biomarkers match",
        many: "{{n}} biomarkers match",
      },
      unknownLab: "lab not named",
      rowMatch: "Row {{row}} ({{name}}, {{date}}) is already recorded as “{{existing}}”",
      rowBadge: "already recorded",
      explain:
        "Two draws on one day are perfectly normal — but the same PDF imported twice doubles every point in your trends. Check the existing record before saving.",
      openExisting: "Open existing record",
      importAnyway: "Import anyway",
      acknowledged: "You chose to import despite a possible duplicate.",
      savedSibling:
        "Another panel from the same day is in your records: {{date}}, {{lab}} — {{shared}}. If this is the same report imported twice, delete one of them.",
    },
    duplicateGroupHint:
      "Two rows mapped to the same biomarker. The best match is kept by default — pick another if needed.",
    duplicatesUnresolved:
      "{{count}} biomarker(s) still have duplicate rows selected — keep only one each.",
    aiDisabledTitle: "AI analysis is disabled",
    aiDisabledDescription:
      "To import lab reports from PDF or photos, enable AI analysis and paste your API key in Settings. Your documents are sent only to the provider you choose, only when you run an import.",
    openSettings: "Open Settings",
    textOnlyTitle: "This model can't read documents",
    textOnlyDescription:
      "{{model}} works with text only, so it can chat but not read photos or PDFs. Pick a model from the “Reads documents” group in Settings to import.",
    selectType: {
      title: "What are you importing?",
      description: "Pick the document type so the AI knows what to look for.",
      continue: "Continue",
    },
    docTypes: {
      lab: "Lab report",
      labDescription: "Blood, urine and other quantitative results.",
      vaccine: "Vaccination certificate",
      vaccineDescription: "Vaccine doses, dates, manufacturers and batches.",
      discharge: "Discharge summary",
      dischargeDescription: "Visit, diagnoses, medications and allergies.",
      imaging: "Imaging report",
      imagingDescription: "Radiology studies — X-ray, CT, MRI, ultrasound — and findings.",
      prescription: "Prescription",
      prescriptionDescription: "Prescribed drugs and supplements with dose and schedule.",
      allergy: "Allergy record",
      allergyDescription: "Allergies and intolerances with reaction and severity.",
    },
    choosePrompt: "Choose a {{type}}",
    extractingDoc: "Reading the document…",
    verifyBadge: "verify",
    reviewBanner: {
      title: "Requires 100% manual review",
      description:
        "Verify every entry against the original document before saving. Nothing here is auto-accepted.",
    },
    vaccineReview: {
      choose: "Choose a vaccination certificate",
      extracting: "Reading the certificate…",
      title: "Review extracted vaccines",
      description:
        "Each dose is matched to a vaccine in your calendar — confirm the match, tick the doses to keep, and correct any field against the original.",
      saving: "Saving vaccines…",
      selectAll: "Select all",
      noMatch: "No match",
      columns: {
        vaccine: "Printed name",
        match: "Matched vaccine",
        dose: "Dose #",
        manufacturer: "Manufacturer",
        batch: "Batch",
        expires: "Expires",
      },
      empty: "No vaccine doses were found in the document.",
      save: "Save {{count}} vaccines",
    },
    dischargeReview: {
      choose: "Choose a discharge summary",
      extracting: "Reading the discharge summary…",
      title: "Review discharge summary",
      description: "Confirm the visit details and pick which records to save.",
      saving: "Saving records…",
      visitTitle: "Visit details",
      typeColumn: "Type",
      detailColumn: "Detail",
      diagnosisBadge: "diagnosis",
      medicationBadge: "medication",
      allergyBadge: "allergy",
      empty: "No diagnoses, medications or allergies were found in the document.",
      save: "Save {{count}} records",
    },
    imagingReview: {
      title: "Review imaging studies",
      description: "Tick the studies to keep and correct any field against the report.",
      empty: "No imaging studies were found in the document.",
      columns: {
        date: "Date",
        modality: "Modality",
        bodyArea: "Body area",
        findings: "Findings",
        facility: "Facility",
      },
      save: "Save {{count}} studies",
    },
    prescriptionReview: {
      title: "Review prescribed medications",
      description: "Tick the medications to keep and correct dose, type and schedule.",
      empty: "No medications were found in the document.",
      columns: {
        name: "Medication",
        type: "Type",
        dose: "Dose",
        schedule: "Schedule",
        purpose: "Purpose",
      },
      duplicate: "already tracked",
      duplicateHint: "A medication with this name is already in your list.",
      save: "Save {{count}} medications",
    },
    allergyReview: {
      title: "Review allergies",
      description: "Tick the allergies to keep and confirm category and severity.",
      empty: "No allergies were found in the document.",
      columns: {
        allergen: "Allergen",
        category: "Category",
        severity: "Severity",
        reaction: "Reaction",
      },
      duplicate: "already recorded",
      duplicateHint: "An allergy to this allergen is already recorded.",
      save: "Save {{count}} allergies",
    },
  },

  // Source-document linking (the original file an import came from)
  sourceFile: {
    title: "Source document",
    attached: "Source file",
    open: "Open original",
    openInApp: "View original",
    openExternally: "Open in default app",
    revealInFinder: "Show in folder",
    page: "Page {{n}}",
    fromPage: "from page {{n}}",
    none: "No source file",
    manualEntry: "Entered manually — no source document.",
    missing: "The original file could not be found. It may have been moved or deleted.",
    previewUnsupported: "Inline preview isn't available for this file type.",
    pdf: "PDF document",
    image: "Image",
    close: "Close",
    loading: "Loading document…",
  },

  // Persistent "needs verification" state for uncertain AI mappings
  needsReview: {
    badge: "{{count}} to review",
    one: "1 result needs review",
    many: "{{count}} results need review",
    panelTitle: "Some results need your review",
    panelDescription:
      "Check the marked rows against the document: biomarker, value and unit. Each row explains why it needs review.",
    rowHint: "Uncertain — verify against the source",
    confirm: "Confirm",
    confirmRow: "Confirm mapping",
    confirmAll: "Confirm all",
    reviewed: "Verified",
    allReviewed: "All results verified",
    verifyAction: "Review & verify",
    // Global indicator (dashboard / nav)
    globalTitle: "Imports awaiting review",
    globalOne: "1 import has unverified results",
    globalMany: "{{count}} imports have unverified results",
    globalCta: "Review now",
    confirmedToast: "Marked as verified",
  },

  // Side-by-side verify screen (document ⟷ extracted values)
  verify: {
    nextPanel: "Review next panel · {{date}}",
    saving: "Saving…",
    notEvaluatedCount: "{{count}} not evaluated",
    title: "Verify import",
    description:
      "Match the source label, value and unit to the document. Correct any differences, then confirm each result.",
    sourcePane: "Original document",
    resultsPane: "Extracted results",
    onlyUncertain: "Only rows needing review",
    showAll: "Show all rows",
    confirm: "Matches document",
    confirmAll: "I checked all remaining results",
    edit: "Edit result",
    done: "Done",
    backToPanel: "Back to panel",
    empty: "Nothing left to verify.",
    jumpToPage: "Go to page {{n}}",
    reviewColumn: "Import review",
    progress: "{{done}} of {{total}} results verified",
    savedAs: "Biomarker in Soma",
    sourceLabel: "Label in the document",
    reasonUnit: "Unit could not be converted",
    reasonAi: "Check the AI-selected biomarker",
    reasonTranslated: "Check the translated biomarker",
    reasonFuzzy: "Check the suggested biomarker",
    reasonDefault: "Check against the document",
    saveConfirm: "Save & verify",
    confirmNext: "Matches · next result",
    unitHelp:
      "Soma could not convert {{unit}} to {{expected}}. Check the unit in the document. Confirming verifies the imported data; it does not resolve the conversion.",
    checkHelp:
      "Verify the imported data here. Reference ranges and high/low flags are shown in the report.",
    bulkHelp: "Already compared every remaining result?",
    saveError: "Could not save your review. Your changes are still here — try again.",
  },

  // Typed AI import errors (replaces the single generic banner)
  importErrors: {
    authTitle: "API key rejected",
    authBody: "Your AI provider rejected the key. Check it in Settings.",
    authAction: "Open Settings",
    rateLimited: "The provider is rate-limiting requests.",
    overloaded: "The AI provider is overloaded.",
    retrying: "Temporary issue — retrying ({{attempt}}/{{max}})…",
    network: "Couldn't reach the AI provider. Check your connection.",
    localUnreachable: "Can't reach {{name}} at {{url}}. Start it and try again.",
    pdfUnsupported:
      "The selected {{provider}} model can't read PDF files. Import a photo or screenshot of each page, or pick a model that reads PDFs (Claude, Gemini, OpenAI, OpenRouter) in Settings.",
    retry: "Try again",
    badDocumentTitle: "No results found",
    badDocumentBody:
      "We couldn't find any values in this file. Is it the right document type, or is the scan readable?",
    switchType: "Change document type",
    truncatedTitle: "Document may be too large",
    truncatedBody:
      "The response was cut off, so some results may be missing. Review carefully or split the file.",
    parseFailed: "The AI returned an unreadable response. Try again.",
    tooLarge:
      "The document is too large for the AI provider. Try splitting the PDF or importing fewer pages at a time.",
    fileTooLarge:
      "This file is larger than {{limit}} MB — too big to send to the AI provider. Split the PDF or use a smaller scan.",
    badRequest:
      "The AI provider rejected the request. The selected model may not accept PDFs or images — pick a vision-capable model in Settings.",
    droppedRows: "{{count}} non-numeric row(s) were skipped (e.g. positive/negative, titres).",
    showDropped: "Show skipped rows",
    dateNotRecognized: "Couldn't read the collection date — defaulted to today. Please set it.",
    truncated:
      "The AI reply hit its length limit and was cut off — rows after the cut are missing. Check the document and add anything missing by hand.",
    genericTitle: "Import failed",
  },

  // Dashboard page
  dashboard: {
    noRecordsTitle: "No records yet",
    recentActivityTitle: "Recent activity",
    fullTimeline: "Full timeline",
    addLabResults: "Add lab results",
    importLab: "Import lab report",
    empty: {
      title: "Your dashboard is hidden",
      description: "You've turned off every dashboard card. Turn some back on to fill this screen.",
      cta: "Choose cards",
    },
    stats: {
      labPanels: "Lab panels",
      outOfRangeLatest: "Out of range (latest panel)",
      activeMedications: "Active medications",
      lastLabDraw: "Last lab draw",
    },
    recentActivity: {
      description: "Add your first lab panel, medication or doctor visit to get started.",
    },
    verdict: {
      calm: "No current alerts",
      attentionOne: "1 thing needs your attention",
      attentionMany: "{{count}} things need your attention",
    },
    safety: {
      label: "Critical allergy",
    },
    attention: {
      title: "Needs attention",
      flagged: "Out of range in the latest panel · {{count}}",
      biomarkersOne: "1 biomarker worsened in your latest panel",
      biomarkersMany: "{{count}} biomarkers worsened in your latest panel",
      diagnosesOne: "1 active diagnosis: {{names}}",
      diagnosesMany: "{{count}} active diagnoses: {{names}}",
      medsEndingOne: "1 medication ends soon: {{names}}",
      medsEndingMany: "{{count}} medications end soon: {{names}}",
      vaccinesOne: "1 vaccine needs action",
      vaccinesMany: "{{count}} vaccines need action",
      reviewOne: "1 import has unverified results",
      reviewMany: "{{count}} imports have unverified results",
    },
  },

  // VisitDetail page
  visitDetail: {
    visitNotFound: "Visit not found",
    deleteVisit: "Delete visit",
    addPrescription: "Add prescription",
    diagnosesTitle: "Diagnoses",
    prescriptionsTitle: "Prescriptions",
    fields: {
      prescription: "Prescription",
      drugName: "Drug / supplement",
      durationDays: "Duration (days)",
      days: "days",
    },
    medicationsTitle: "Medications",
    noMedications: "No medications linked to this visit.",
  },

  // Diagnosis detail page
  diagnosisDetail: {
    notFound: "Diagnosis not found",
    detailsTitle: "Details",
  },

  // Medication detail page
  medicationDetail: {
    notFound: "Medication not found",
    detailsTitle: "Details",
    endDate: "End date",
  },

  // Cross-entity "Related" blocks (visit ↔ diagnosis ↔ medication)
  related: {
    title: "Related",
    fromVisit: "From visit",
    treatedBy: "Treated by",
    treats: "Treats",
    prescribedAt: "Prescribed at",
    visit: "Visit",
  },

  // Full-text search + command palette
  search: {
    title: "Search",
    open: "Search",
    placeholder: "Search records, sections and actions…",
    timelineFilter: "Filter events…",
    esc: "Esc",
    hint: "Start typing to search records, or pick a section below",
    noResults: 'No results for "{{query}}"',
    noResultsHint: "Try a shorter word, or part of a name — spelling is forgiven.",
    footer: "↑↓ move · Tab group · Enter open · Esc close",
    resultCount: {
      one: "{{count}} match",
      few: "{{count}} matches",
      many: "{{count}} matches",
    },
    groups: {
      commands: "Go to",
      recent: "Recent",
      nav: "Section",
      action: "Action",
    },
    commands: {
      newLabPanel: "New lab panel",
      importLabs: "Import lab results",
      compareLabs: "Compare lab panels",
      newImaging: "Add imaging record",
      emergencyCard: "Emergency card",
      settings: "Settings",
    },
    types: {
      biomarker: "Biomarker",
      lab_panel: "Lab",
      lab_result: "Result",
      lab_finding: "Finding",
      visit: "Visit",
      diagnosis: "Diagnosis",
      medication: "Medication",
      prescription: "Prescription",
      allergy: "Allergy",
      vaccine: "Vaccine",
      symptom: "Symptom",
      imaging: "Imaging",
      health_note: "Note",
      weight_log: "Weight",
      bp_log: "Blood pressure",
      lifestyle_log: "Lifestyle",
      retest: "Re-test",
      attachment: "File",
      chat_thread: "Chat",
    },
  },

  // Emergency card
  emergency: {
    title: "Emergency card",
    description: "A printable summary of critical health information for first responders.",
    exportHtml: "Export HTML",
    exportPdf: "Export PDF",
    openCard: "Emergency card",
    incompleteBanner: "Blood type or emergency contact is missing — this card may be incomplete.",
    updateProfile: "Update profile →",
    exportError: "Could not export the emergency card. Please try again.",
    sections: {
      identity: "Identity",
      criticalStatus: "Critical status",
      contact: "Emergency contact",
      insurance: "Insurance & assistance",
      notes: "Important notes",
      allergies: "Allergies",
      medications: "Active medications",
      diagnoses: "Active diagnoses",
      vaccines: "Recent vaccines",
    },
    criticalStatus: {
      pregnancy: "Pregnancy",
      codeStatus: "Resuscitation",
      organDonor: "Organ donor",
      yes: "Yes",
      no: "No",
      pregnancyValues: {
        not_pregnant: "Not pregnant",
        pregnant: "Pregnant",
        postpartum: "Postpartum",
        unknown: "Unknown",
      },
      codeStatusValues: {
        full_code: "Full code",
        dnr: "DNR (do not resuscitate)",
        dni: "DNI (do not intubate)",
      },
    },
    identity: {
      name: "Name",
      dob: "Date of birth",
      age: "Age",
      ageValue: "{{years}} years",
      sex: "Sex",
      bloodType: "Blood type",
      citizenship: "Citizenship",
      languages: "Languages",
    },
    insurance: {
      insurer: "Insurer",
      policyNumber: "Policy #",
      phone: "24/7 assistance",
    },
    emptyInsurance: "No insurance recorded — add in Settings.",
    contact: {
      name: "Name",
      phone: "Phone",
      relation: "Relation",
      empty: "No emergency contact set — add one in Settings.",
    },
    allergies: {
      allergen: "Allergen",
      severity: "Severity",
      reaction: "Reaction",
      resolved: "Resolved",
      none: "No known allergies recorded.",
    },
    medications: {
      name: "Medication",
      dose: "Dose",
      schedule: "Schedule",
      since: "Since",
      none: "No active medications.",
      asNeededTitle: "As needed (PRN)",
    },
    diagnoses: {
      name: "Diagnosis",
      icd: "ICD",
      date: "Date",
      none: "No active diagnoses.",
    },
    vaccines: {
      name: "Vaccine",
      date: "Date",
      dose: "Dose",
      doseValue: "#{{n}}",
      expires: "Expires",
      expired: "Expired",
      none: "No vaccines recorded.",
    },
    footer:
      "Generated by Soma on {{date}}. Contains data as of export time. Always verify with treating physician.",
    settings: {
      title: "Emergency info",
      description: "Surfaced on the emergency card for first responders.",
      name: "Contact name",
      phone: "Phone",
      relation: "Relation",
      citizenship: "Citizenship",
      citizenshipPlaceholder: "e.g. Russia",
      languages: "Languages",
      languagesPlaceholder: "e.g. Russian, English",
      insurer: "Insurer",
      policyNumber: "Policy #",
      assistancePhone: "Assistance phone",
      notes: "Critical notes",
      notesHint: "Critical info for first responders: pacemaker, implants, transfusion refusal…",
      pregnancy: "Pregnancy",
      codeStatus: "Resuscitation",
      organDonor: "Organ donor",
      notSet: "Not specified",
      save: "Save",
      saved: "Saved",
    },
  },

  // Journal page (weight / blood pressure / symptoms)
  journal: {
    title: "Journal",
    description: "Track weight, blood pressure and symptoms over time.",
    tabs: {
      overview: "Overview",
      weight: "Weight",
      bp: "Blood pressure",
      symptoms: "Symptoms",
    },
    overview: {
      activity: "Activity log",
      noData: "No entries in this range",
      emptyTitle: "Nothing logged yet",
      emptyDescription:
        "Log weight, blood pressure or symptoms and they will appear here together.",
      entries: "{{n}} logged",
      pulse: "{{n}} bpm",
      ranges: {
        "3m": "3M",
        "6m": "6M",
        "1y": "1Y",
        all: "All",
      },
    },
  },

  weight: {
    chartTitle: "Weight trend",
    targetLabel: "Target",
    logWeight: "Log weight",
    emptyTitle: "No weight entries yet",
    emptyDescription: "Log your weight to see how it trends over time.",
    addFirst: "Log first weight",
    table: {
      date: "Date",
      weight: "Weight",
      notes: "Notes",
    },
    dialog: {
      titleAdd: "Log weight",
      titleEdit: "Edit weight entry",
    },
    fields: {
      weight: "Weight",
      notesOptional: "Notes (optional)",
    },
  },

  weightGoal: {
    set: "Set goal",
    titleAdd: "Set a weight goal",
    titleEdit: "Edit weight goal",
    description:
      "Draws a glide path from your starting weight to the target, so you can see whether you are tracking ahead or behind.",
    startWeight: "Starting weight",
    startDate: "Start date",
    targetWeight: "Target weight",
    targetDate: "Target date",
    save: "Set goal",
    remove: "Remove goal",
    removedToast: "Weight goal removed",
    today: "Today",
    planLabel: "Plan",
    ahead: "{{v}} ahead",
    behind: "{{v}} behind",
    onTrack: "on track",
    expired: "deadline passed",
    upcoming: "not started yet",
  },

  bp: {
    chartTitle: "Blood pressure trend",
    systolic: "Systolic",
    diastolic: "Diastolic",
    logReading: "Log reading",
    emptyTitle: "No blood-pressure readings yet",
    emptyDescription: "Log a reading to track systolic and diastolic over time.",
    addFirst: "Log first reading",
    crisisBanner:
      "A reading in the last 7 days is in the hypertensive-crisis range (systolic > 180 or diastolic > 120). If you have symptoms such as chest pain, shortness of breath or vision changes, seek emergency medical attention.",
    status: {
      stage2: "Stage 2",
      crisis: "Crisis",
    },
    crisisHint: "This value is in the hypertensive-crisis range.",
    table: {
      date: "Date",
      time: "Time",
      reading: "Reading",
      pulse: "Pulse",
      status: "Status",
      notes: "Notes",
    },
    dialog: {
      titleAdd: "Log blood pressure",
      titleEdit: "Edit reading",
    },
    fields: {
      timeOptional: "Time (optional)",
      systolic: "Systolic",
      diastolic: "Diastolic",
      heartRate: "Heart rate",
      position: "Position",
      arm: "Arm",
      notesOptional: "Notes (optional)",
    },
    position: {
      sitting: "Sitting",
      standing: "Standing",
      supine: "Supine",
    },
    arm: {
      left: "Left",
      right: "Right",
    },
  },

  symptoms: {
    thresholdLabel: "Showing severity ≥ {{n}}",
    showAll: "Show all",
    logSymptom: "Log symptom",
    emptyTitle: "No symptoms logged yet",
    emptyDescription: "Log symptoms with a severity to spot patterns over time.",
    addFirst: "Log first symptom",
    previouslyLogged: "Previously logged",
    table: {
      date: "Date",
      time: "Time",
      symptom: "Symptom",
      severity: "Severity",
      notes: "Notes",
    },
    dialog: {
      titleAdd: "Log symptom",
      titleEdit: "Edit symptom",
    },
    fields: {
      symptomName: "Symptom",
      timeOptional: "Time (optional)",
      severity: "Severity",
      notesOptional: "Notes (optional)",
    },
    namePlaceholder: "e.g. Headache, Fatigue",
  },

  symptomSeverity: {
    "1": "1 — Minimal",
    "2": "2 — Very mild",
    "3": "3 — Mild",
    "4": "4 — Mild-moderate",
    "5": "5 — Moderate",
    "6": "6 — Moderate-severe",
    "7": "7 — Severe",
    "8": "8 — Very severe",
    "9": "9 — Intense",
    "10": "10 — Incapacitating",
  },

  // Imaging records
  imaging: {
    title: "Imaging",
    description: "X-ray, CT, MRI, ultrasound and other imaging studies.",
    newRecord: "New record",
    emptyTitle: "No imaging records yet",
    emptyDescription: "Add an imaging study to keep your radiology history in one place.",
    addFirst: "Add first record",
    back: "Imaging",
    table: {
      date: "Date",
      modality: "Modality",
      bodyArea: "Body area",
      facility: "Facility",
      visit: "Visit",
    },
    newTitle: "New imaging record",
    editTitle: "Edit imaging record",
    newDescription: "Record an imaging study and its findings.",
    studyDetailsTitle: "Study details",
    findingsTitle: "Findings",
    delete: "Delete record",
    fields: {
      date: "Date",
      modality: "Modality",
      bodyArea: "Body area",
      facility: "Facility",
      city: "City",
      country: "Country",
      visit: "Visit",
      findings: "Findings",
      radiologist: "Radiologist",
    },
    bodyAreaPlaceholder: "e.g. Lumbar spine, Chest",
    noVisit: "No linked visit",
    visitLabel: "{{date}} — {{doctor}}",
    visitLabelNoDoctor: "{{date}} — visit",
  },

  imagingModality: {
    xray: "X-ray",
    ct: "CT",
    mri: "MRI",
    ultrasound: "Ultrasound",
    pet: "PET",
    other: "Other",
  },

  biomarkerSymptoms: {
    toggle: "Symptoms",
  },

  breadcrumb: {
    back: "Back",
    labPanelNew: "New panel",
    importWizard: "AI import",
    verify: "Verify",
    imagingNew: "New study",
    imagingEdit: "Edit study",
  },

  // Lifestyle context (sleep / training / stress) — v0.3 AI enrichment
  lifestyle: {
    title: "Lifestyle",
    description:
      "Daily sleep, training and stress — context that sharpens your trends and AI analysis.",
    logToday: "Log today",
    logEntry: "Log day",
    emptyTitle: "No lifestyle entries yet",
    emptyDescription: "Log how you slept, trained and felt. It enriches your trends and Soma AI.",
    addFirst: "Log your first day",
    aiNote: "Your logged lifestyle context is included in Soma AI and trend interpretation.",
    windowNote: "Averages over the last {{days}} days, from {{count}} logged day(s).",
    noWindowData: "No entries in the last {{days}} days.",
    cards: {
      sleep: "Sleep",
      training: "Training",
      stress: "Stress & energy",
    },
    metrics: {
      avgSleep: "Avg sleep",
      avgSleepQuality: "Sleep quality",
      trainingLoad: "Training",
      trainingDays: "{{count}} day(s)",
      avgStress: "Avg stress",
      avgEnergy: "Avg energy",
      restingHr: "Resting HR",
      steps: "Avg steps",
      hours: "{{n}} h",
      minutes: "{{n}} min",
      perWeek: "{{n}} / wk",
      scale5: "{{n}}/5",
      bpm: "{{n}} bpm",
      noData: "—",
    },
    fields: {
      date: "Date",
      sleepHours: "Sleep (hours)",
      sleepQuality: "Sleep quality",
      trainingMinutes: "Training (minutes)",
      trainingIntensity: "Intensity",
      steps: "Steps",
      restingHeartRate: "Resting heart rate",
      stressLevel: "Stress level",
      energyLevel: "Energy level",
      notesOptional: "Notes (optional)",
      notSet: "—",
    },
    intensity: {
      light: "Light",
      moderate: "Moderate",
      intense: "Intense",
    },
    scale: {
      "1": "1 — very low",
      "2": "2 — low",
      "3": "3 — moderate",
      "4": "4 — high",
      "5": "5 — very high",
    },
    table: {
      date: "Date",
      sleep: "Sleep",
      training: "Training",
      stress: "Stress",
      energy: "Energy",
      notes: "Notes",
    },
    dialog: {
      titleAdd: "Log lifestyle day",
      titleEdit: "Edit lifestyle day",
    },
    integrations: {
      title: "Connected sources",
      comingSoon: "Coming soon",
      body: "Apple Health, Google Fit and Health Connect sync is on the roadmap. For now, enter sleep, training and stress by hand — the data model is already shaped for an automatic sync later.",
      docNote: "See docs/health-data-integrations.md for the integration design.",
    },
  },

  // Notifications feed (in-app only — never an OS notification)
  notifications: {
    title: "Notifications",
    description:
      "Medication nudges, scheduled re-tests and vaccine boosters — in-app only, nothing leaves your device.",
    emptyTitle: "You're all caught up",
    emptyDescription: "Medication reminders, due re-tests and vaccine boosters will appear here.",
    feedTitle: "Feed",
    prefs: {
      title: "What you get notified about",
      description: "Mute categories you don't want. Applies to the feed and the bell badge.",
      medication: {
        label: "Medication reminders",
        desc: "Daily nudge for standing medications you haven't logged yet.",
      },
      retest: {
        label: "Re-test reminders",
        desc: "Alerts when a scheduled marker or panel is due to be re-checked.",
      },
      retestUpcoming: {
        label: "Include upcoming re-tests",
        desc: "Show re-tests due soon too — turn off to only get due and overdue ones.",
      },
      vaccines: {
        label: "Vaccine reminders",
        desc: "Boosters that are due or overdue and lapsed certificates. Hiding one here hides it everywhere.",
      },
    },
    dismiss: "Dismiss",
    dismissed: "Dismissed",
    showDismissed: "Show dismissed ({{count}})",
    hideDismissed: "Hide dismissed",
    restore: "Restore",
    medication: {
      title: "Take {{name}}",
      due: "Scheduled for today — not logged yet",
      atTimes: "At {{times}}",
      open: "Medications",
    },
    vaccine: {
      title: "{{name}} vaccine",
      overdue: "Booster overdue",
      due: "Due now",
      expired: "Certificate expired {{date}}",
      last: "last shot {{date}}",
    },
    retest: {
      title: "{{label}} re-test",
      dueToday: "Due today",
      due: "Due {{date}}",
      overdue: "Overdue by {{days}} day(s)",
      upcoming: "Due in {{days}} day(s)",
      noAnchor: "Set a last-tested date to start the cadence",
      open: "Open",
    },
    schedules: {
      title: "Re-testing schedules",
      description: "Set a cadence to be reminded to re-check a marker every few months.",
      add: "Add schedule",
      emptyTitle: "No re-test schedules",
      emptyDescription: "Add a marker or panel you want to re-check on a regular cadence.",
      every: "Every {{n}} month(s)",
      nextDue: "Next due",
      lastTested: "Last tested",
      status: "Status",
      active: "Active",
      paused: "Paused",
      pause: "Pause",
      resume: "Resume",
      table: {
        label: "What",
        every: "Cadence",
        lastTested: "Last tested",
        nextDue: "Next due",
        status: "Status",
      },
      dialog: {
        titleAdd: "Add re-test schedule",
        titleEdit: "Edit re-test schedule",
      },
      fields: {
        label: "Label",
        labelPlaceholder: "e.g. Lipid panel, Vitamin D, TSH",
        biomarker: "Linked biomarker (optional)",
        biomarkerNone: "None",
        intervalMonths: "Re-test every (months)",
        lastTestedDate: "Last tested (optional)",
        notesOptional: "Notes (optional)",
      },
    },
  },

  // Doctor report (PDF generator)
  doctorReport: {
    title: "Doctor report",
    description: "Generate a clean PDF summary of your record to share with a clinician.",
    intro:
      "A printable summary of your current problems, medications, allergies and recent results. Built locally on your device — nothing is uploaded.",
    generate: "Generate PDF",
    generating: "Generating…",
    rangeLabel: "Time range for history",
    range: {
      last6m: "Last 6 months",
      last12m: "Last 12 months",
      all: "All time",
      custom: "Custom",
    },
    from: "From",
    to: "To",
    sectionsLabel: "Include sections",
    sections: {
      diagnoses: "Diagnoses",
      medications: "Medications",
      allergies: "Allergies",
      labs: "Lab results",
      visits: "Visits",
      imaging: "Imaging",
      vaccines: "Vaccines",
      lifestyle: "Lifestyle",
    },
    saved: "Report saved",
    cancelled: "Export cancelled",
    pdf: {
      title: "Health summary",
      preparedFor: "Prepared for {{name}}",
      generatedOn: "Generated {{date}}",
      rangeAll: "Full history",
      rangeFromTo: "{{from}} – {{to}}",
      rangeUpTo: "Up to {{to}}",
      rangeFrom: "From {{from}}",
      none: "None recorded",
      identity: {
        heading: "Patient",
        dob: "Date of birth",
        age: "{{years}} y",
        sex: "Sex",
        bloodType: "Blood type",
      },
      diagnoses: {
        heading: "Diagnoses",
        active: "Active",
        inactive: "Past / resolved",
        since: "since {{date}}",
      },
      medications: {
        heading: "Medications",
        current: "Current",
        asNeeded: "As needed",
        past: "Past",
        since: "since {{date}}",
        until: "until {{date}}",
      },
      allergies: {
        heading: "Allergies",
        resolved: "resolved",
      },
      abnormal: {
        heading: "Out-of-range markers (latest)",
      },
      labs: {
        heading: "Lab results",
        panel: "{{name}} · {{date}}",
        panelNoName: "Lab panel · {{date}}",
        marker: "Marker",
        value: "Value",
        reference: "Reference",
        outOfRange: "out of range",
      },
      visits: {
        heading: "Visits",
      },
      imaging: {
        heading: "Imaging",
      },
      vaccines: {
        heading: "Vaccines",
        dose: "dose {{n}}",
      },
      lifestyle: {
        heading: "Lifestyle context",
        summary: "Averages over {{count}} logged day(s)",
        sleep: "Sleep {{n}} h",
        sleepQuality: "Sleep quality {{n}}/5",
        training: "Training {{n}} min total",
        stress: "Stress {{n}}/5",
        energy: "Energy {{n}}/5",
        restingHr: "Resting HR {{n}} bpm",
      },
      flags: {
        low: "low",
        high: "high",
        critical: "critical",
      },
      disclaimer:
        "Generated by Soma from self-entered data. This is a personal summary, not an official medical record, and not medical advice. Verify against source documents.",
    },
  },

  // At-rest database encryption (optional)
  dbEncryption: {
    title: "Database encryption",
    description: "Encrypt your local database at rest. Optional, off by default.",
    statusOff: "Off",
    statusOn: "On",
    on: "Encryption is on",
    off: "Your database is not encrypted at rest.",
    howItWorks:
      "When enabled, Soma keeps your database encrypted on disk (Argon2id + AES-256-GCM) whenever the app is closed, and decrypts it on launch. Data is only in the clear while the app is running.",
    modeLabel: "Unlock mode",
    modeKeychain: "Automatic (OS keychain)",
    modeKeychainDesc:
      "The key lives in your OS keychain; Soma unlocks automatically at launch. Protects against offline disk theft. Lowest friction.",
    modePassphrase: "Passphrase on launch",
    modePassphraseDesc:
      "You type a passphrase each launch; the key is never written to disk. Strongest — resists a compromised keychain.",
    passphrase: "Passphrase",
    passphraseConfirm: "Confirm passphrase",
    passphraseHint: "At least 8 characters. There is no recovery if you forget it.",
    enable: "Enable encryption",
    disable: "Turn off encryption",
    enabling: "Enabling…",
    disabling: "Turning off…",
    changeMode: "Change mode",
    warning:
      "If you forget your passphrase, your encrypted data cannot be recovered — by anyone, including the Soma developers.",
    mismatch: "Passphrases don't match.",
    tooShort: "Passphrase must be at least 8 characters.",
    enabledToast: "Database encryption enabled",
    disabledToast: "Database encryption turned off",
    modeChangedToast: "Unlock mode updated",
    error: "Could not change encryption settings",
    requiresKeychainNote:
      "Encryption stores its key in the OS keychain, so a working keychain is required.",
    keychainUpdateWarning:
      "Your system may request access again after an update. Save your recovery key in case you lose access to the system keychain.",
    showRecoveryKey: "Show recovery key",
    recoveryKeyTitle: "Save your recovery key",
    recoveryKeyIntro:
      "This is the key that decrypts your database. Write it down or put it in a password manager. Anyone with it can read your health data, and without it an update that breaks keychain access leaves your records unreachable.",
    recoveryKeySaved: "I've saved this key somewhere safe",
    recoveryKeyDone: "Done",
  },

  // Startup recovery gate: encrypted data Soma could not open. Shown INSTEAD of
  // onboarding — a vault on disk means the user has data, never a first run.
  keyAccess: {
    title: "Unlocking your health records",
    attachments: "Unlocking your documents",
    mac: "Soma needs its encryption key from macOS Keychain to open your local data.",
    other: "Soma is requesting the encryption key from your system key store.",
    password: "If macOS asks, enter your “login” keychain password in the system dialog.",
    once: "— this time only",
    always: "— remember access to this key",
    blocked: "Soma couldn’t access its key",
    more: "More options",
  },
  vaultBlocked: {
    title: "Your health data is encrypted and Soma can't open it",
    safe: "Everything is still on your disk. Soma has not deleted, changed or reset anything, and it will not start a new database while your encrypted data is there.",
    likelyCause: "What's going on",
    cause: {
      probeFailed:
        "Soma couldn't check whether your database is encrypted, so it stopped rather than risk starting a blank one over your records.",
      vaultUnreadable:
        "The encrypted file is there but Soma can't read its header. It may have been written by a newer version of Soma, or damaged in a copy.",
      keyMissing:
        "Your database is encrypted with a key kept in the system keychain, and that key is no longer there.",
      keyUnavailable:
        "The system didn’t provide the encryption key. Your files are still on disk. Try again and allow access in the system dialog.",
      plaintextSuspicious:
        "There's an unencrypted database next to your vault, but it's far too small to be yours — most likely an empty one created by mistake. Soma won't open it in place of your real data.",
      unlockFailed:
        "Soma found the key but decrypting failed. The key may belong to a different vault, or the file may be damaged.",
    },
    adHocSigning: "After an update, macOS may ask you to grant Soma access to its key again.",
    retry: "Try again",
    quarantine: "Set that file aside and unlock the vault",
    keyLabel: "Recovery key",
    keyPlaceholder: "64 hexadecimal characters",
    keyHint:
      "If you saved a recovery key, paste it here. You can also read it out of the keychain yourself — run this in Terminal and approve the prompt:",
    unlockWithKey: "Unlock with this key",
    openFolder: "Show my data folder",
    recoverTool:
      "Whatever happens here, your files can also be recovered outside the app with the soma-recover tool shipped in the Soma source repository. It reads the same format and never writes into this folder.",
  },

  // Unlock gate (passphrase mode, shown before the app loads)
  unlock: {
    title: "Unlock Soma",
    description: "Enter your database passphrase to decrypt your health data.",
    passphrase: "Passphrase",
    unlock: "Unlock",
    unlocking: "Unlocking…",
    wrong: "Wrong passphrase — try again.",
    error: "Could not unlock the database.",
    forgot:
      "Forgot it? Encrypted data can't be recovered without the passphrase. You can restore from an unencrypted backup or start fresh.",
  },

  // Biomarkers list controls + status badge (added together, one block)
  biomarkerList: {
    allCategories: "All categories",
    count: "{{shown}} of {{total}}",
    reset: "Reset filters",
    emptyFiltered: "Nothing matches the current filters: {{filters}}.",
    refRange: "Ref.",
    noRefRange: "No reference range",
    status: {
      all: "Any status",
      withData: "With data",
      outOfRange: "Out of range",
      notOptimal: "In range, not optimal",
      optimal: "Optimal",
      notEvaluated: "Not evaluated",
      noData: "No data",
    },
    sort: {
      attention: "Needs attention first",
      name: "By name",
      recent: "Recently measured first",
      stale: "Longest unmeasured first",
      change: "Biggest recent change first",
    },
    activeFilter: {
      query: "search \u201c{{query}}\u201d",
      status: "status: {{value}}",
      category: "category: {{value}}",
    },
  },
  flagBadge: {
    inRange: "in range",
    notEvaluated: "not evaluated",
    thresholdHint: "The reported bound does not establish whether the value is in range.",
    notEvaluatedHint: "Unit not recognized \u2014 value not checked against its reference range",
    low: "low",
    high: "high",
    critical: "critical",
  },
  recordCard: {
    noDose: "Dose not set",
    onset: "Onset {{date}}",
  },
} as const;

export type TranslationKeys = typeof en;
