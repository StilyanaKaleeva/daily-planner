/**
 * @fileoverview Daily Planner Application
 * Core logic for managing the daily planner interface.
 *
 * Functions handled in this file:
 * - Generates the weekly timeline and handles day/week navigation.
 * - Manages daily tasks, habits, and scheduled appointments.
 * - Processes recurring logic for tasks and habits (once, weekly, every day).
 * - Automatically saves notes and reminders while typing.
 * - Controls the drag-and-drop custom mood emoji system.
 */

document.addEventListener('DOMContentLoaded', () => {
    // =========================================================================
    // 1. DOM ELEMENTS
    // =========================================================================

    // Safely selects an element by ID or throws an error if it's missing in the HTML
    const getRequiredElement = (id) => {
        const element = document.getElementById(id);
        if (!element) throw new Error(`Missing required DOM element: #${id}`);
        return element;
    };

    // To do List
    const taskInput = getRequiredElement('taskInput');
    const addTaskButton = getRequiredElement('addTaskButton');
    const pendingTaskList = getRequiredElement('pendingTaskList');
    const completedTaskList = getRequiredElement('completedTaskList');
    const pendingCountElement = getRequiredElement('pendingCount');
    const completedCountElement = getRequiredElement('completedCount');
    const todoTitle = getRequiredElement('todoTitle');

    // Text Areas (Notes & Remember
    const notesInput = getRequiredElement('notesInput');
    const rememberInput = getRequiredElement('rememberInput');

    // Timeline Navigation
    const weeklyTimeline = getRequiredElement('weeklyTimeline');
    const weekTitle = getRequiredElement('weekTitle');
    const prevWeekBtn = getRequiredElement('prevWeekBtn');
    const nextWeekBtn = getRequiredElement('nextWeekBtn');
    const backToTodayBtn = getRequiredElement('backToTodayBtn');

    // Appointments
    const appointmentTime = getRequiredElement('appointmentTime');
    const appointmentText = getRequiredElement('appointmentText');
    const appointmentList = getRequiredElement('appointmentList');

    // Mood Tracker
    const moodContainer = getRequiredElement('moodContainer');
    const addEmojiBtn = getRequiredElement('addEmojiBtn');
    const emojiInputContainer = getRequiredElement('emojiInputContainer');
    const newEmojiInput = getRequiredElement('newEmojiInput');

    // Habits Tracker
    const habitList = getRequiredElement('habitList');
    const newHabitInput = getRequiredElement('newHabitInput');
    const addHabitBtn = getRequiredElement('addHabitBtn');

    // Item Deletion Modal
    const customModal = getRequiredElement('customModal');
    const modalBtnOnlyToday = getRequiredElement('modalBtnOnlyToday');
    const modalBtnAll = getRequiredElement('modalBtnAll');
    const modalBtnCancel = getRequiredElement('modalBtnCancel');

    // Add Recurring Habit Modal
    const addHabitModal = getRequiredElement('addHabitModal');
    const modalBtnAddOnce = getRequiredElement('modalBtnAddOnce');
    const modalBtnAddWeek = getRequiredElement('modalBtnAddWeek');
    const modalBtnAddEveryday = getRequiredElement('modalBtnAddEveryday');
    const modalBtnCancelAdd = getRequiredElement('modalBtnCancelAdd');

    // Add Recurring Task Modal
    const addTaskModal = getRequiredElement('addTaskModal');
    const modalBtnAddTaskOnce = getRequiredElement('modalBtnAddTaskOnce');
    const modalBtnAddTaskWeek = getRequiredElement('modalBtnAddTaskWeek');
    const modalBtnAddTaskEveryday = getRequiredElement('modalBtnAddTaskEveryday');
    const modalBtnCancelAddTask = getRequiredElement('modalBtnCancelAddTask');

    // App Notifications & Daily Quote
    const notificationElement = getRequiredElement('notification');
    const quoteText = getRequiredElement('quoteText');
    const quoteAuthor = getRequiredElement('quoteAuthor');

    // =========================================================================
    // 2. APP STATE & DATA LOADING
    // =========================================================================

    // Memory variables that track what the user is currently looking at or doing
    let currentSelectedDate = '';      // The specific day currently open (e.g., '2026-07-09')
    let weekOffset = 0;                // Tracks if we navigated to Next Week (+1) or Previous Week (-1)

    // Temporary memory for active popups and processes
    let notificationTimeout;           // Controls how long the notification popup stays on screen
    let itemPendingRemoval = null;     // Remembers which task/habit you are trying to delete
    let pendingHabitText = '';         // Remembers the habit text while the "Repeat" modal is open
    let pendingTaskText = '';          // Remembers the task text while the "Repeat" modal is open
    let quoteRequestController = null; // Prevents loading the wrong quote if you click through days too fast

    /**
     * Safely loads saved data from the browser's memory.
     * If the saved data is somehow corrupted, it prevents a crash and loads a safe default instead.
     */
    const readStorage = (key, fallback) => {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : fallback;
        } catch (error) {
            console.error(`Error loading ${key} from memory:`, error);
            return fallback;
        }
    };

    // Load the main planner data (tasks, notes, appointments) and custom mood emojis
    let appData = readStorage('plannerWeeklyData', {});
    let customEmojis = readStorage('plannerEmojis', ['🤩', '🙂', '😐', '🥱', '😠']);

    // =========================================================================
    // 3. CORE UTILITIES & PERSISTENCE
    // =========================================================================

    // Generates a unique ID for tasks or habits and formats dates to YYYY-MM-DD
    const getUniqueId = () => Date.now().toString() + Math.floor(Math.random() * 1000);
    const formatDate = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

    // Saves planner entries to localStorage and shows a notification if storage is full
    function saveAppData() {
        try {
            localStorage.setItem('plannerWeeklyData', JSON.stringify(appData));
        } catch (error) {
            console.error('Failed to save planner data:', error);
            showNotification('Error saving data! Check browser storage limits.', document.body);
        }
    }

    // Saves custom mood emojis to localStorage
    function saveCustomEmojis() {
        try {
            localStorage.setItem('plannerEmojis', JSON.stringify(customEmojis));
        } catch (error) {
            console.error('Failed to save custom emojis:', error);
            showNotification('Error saving emojis!', document.body);
        }
    }

    /**
     * Initializes empty data arrays and objects for a newly selected date.
     * Prepopulates default habits if the day has no existing habit records.
     */
    function initDataForDate(dateStr) {

        // If this day is opened for the first time, create its default blank structure
        if (!appData[dateStr]) {
            appData[dateStr] = {
                tasks: [], notes: '', appointments: [], remember: '', quote: '', habits: [], mood: ''
            };
        }

        // Data cleanup - fix legacy bug where appointments might have been saved as a string
        if (typeof appData[dateStr].appointments === 'string') {
            appData[dateStr].appointments = [];
        }

        // If the day has no habits and user hasn't cleared them manually, add starter defaults
        if (!appData[dateStr].habits || appData[dateStr].habits.length === 0) {
            if (!appData[dateStr].clearedHabits) {
                appData[dateStr].habits = [{
                    id: getUniqueId() + 'h1',
                    text: 'Drink 2L Water',
                    completed: false,
                    groupId: null
                }, {
                    id: getUniqueId() + 'h2',
                    text: 'Workout',
                    completed: false,
                    groupId: null
                }, {id: getUniqueId() + 'h3', text: 'Read 20 pages', completed: false, groupId: null}];
            }
        }
    }

    /**
     * Positions and displays the contextual notification element directly above the target input.
     */
    function showNotification(message, targetElement) {
        if (notificationTimeout) clearTimeout(notificationTimeout);
        notificationElement.textContent = message;
        const rect = targetElement.getBoundingClientRect();
        notificationElement.style.top = `${rect.top + window.scrollY - 55}px`;
        notificationElement.style.left = `${rect.left + window.scrollX}px`;
        notificationElement.classList.remove('is-hidden');
        notificationElement.classList.add('show');
        notificationTimeout = setTimeout(() => {
            notificationElement.classList.remove('show');
        }, 2500);
    }

    // =========================================================================
    // 4. RECURRING ITEMS & EDITING LOGIC
    // =========================================================================

    /**
     * Calculates and returns an array of dates based on the selected repeat type.
     * Supports: 'once' (current day), 'this_week' (all 7 days of current week), or 'everyday' (next 365 days).
     */
    function getDatesForRepeat(repeatType) {
        let dates = [];
        if (repeatType === 'once') {
            dates.push(currentSelectedDate);
        } else if (repeatType === 'this_week') {
            // Find the target date relative to the active week navigation offset
            const today = new Date();
            const targetDate = new Date(today);
            targetDate.setDate(today.getDate() + (weekOffset * 7));

            // Determine Monday as the starting point of that specific week
            const dayOfWeek = targetDate.getDay() === 0 ? 7 : targetDate.getDay();
            const startOfWeek = new Date(targetDate);
            startOfWeek.setDate(targetDate.getDate() - dayOfWeek + 1);

            // Populate the array with all 7 days of that week
            for (let i = 0; i < 7; i++) {
                const d = new Date(startOfWeek);
                d.setDate(startOfWeek.getDate() + i);
                dates.push(formatDate(d));
            }
        } else if (repeatType === 'everyday') {
            // Generate daily intervals for the next full year starting from the active date
            const baseDate = new Date(currentSelectedDate);
            for (let i = 0; i < 365; i++) {
                const d = new Date(baseDate);
                d.setDate(baseDate.getDate() + i);
                dates.push(formatDate(d));
            }
        }
        return dates;
    }

    /**
     * Adds a new task or habit to all calculated repeat dates.
     * Skips duplicates and groups linked recurring entries using a shared ID.
     */
    function addRecurringEntity(type, text, repeat, inputElement, modalElement) {
        if (!text) return;

        // Get target dates and generate a unique group ID if the entry repeats
        const datesToPopulate = getDatesForRepeat(repeat);
        const sharedGroupId = repeat !== 'once' ? getUniqueId() : null;
        const arrayKey = type === 'task' ? 'tasks' : 'habits';
        let addedCount = 0;

        // Insert the entry into each calculated date while avoiding exact text duplicates
        datesToPopulate.forEach(dStr => {
            initDataForDate(dStr);
            const isDup = appData[dStr][arrayKey].some(item => item.text.toLowerCase() === text.toLowerCase());
            if (!isDup) {
                appData[dStr][arrayKey].push({
                    id: getUniqueId() + Math.random().toString(36).substr(2, 4),
                    text: text,
                    completed: false,
                    groupId: sharedGroupId
                });
                addedCount++;
            }
        });

        // Save data, clear inputs and notify the user if new items were successfully created
        if (addedCount > 0) {
            saveAppData();
            inputElement.value = "";
            if (type === 'task') renderTasks(); else renderHabits();
            if (repeat !== 'once') showNotification(`Added to ${addedCount} days!`, inputElement);
        }

        // Clean up temporary references and hide the repeat choices modal popup
        if (type === 'task') pendingTaskText = ''; else pendingHabitText = '';
        modalElement.classList.remove('show');
    }

    /**
     * Updates the text of an edited task or habit.
     * If the item is part of a recurring series, it updates the text across all days.
     */
    function updateRecurringItemText({type, item, updatedText, inputElement}) {
        const arrayKey = type === 'task' ? 'tasks' : 'habits';
        const duplicateMessage = type === 'task' ? 'This task already exists!' : 'This goal already exists!';

        if (!updatedText) return false;

        // Check if another entry with the new text already exists on the current active day
        const isDuplicate = appData[currentSelectedDate][arrayKey].some(existingItem => existingItem.text.toLowerCase() === updatedText.toLowerCase() && existingItem.id !== item.id);

        if (isDuplicate) {
            showNotification(duplicateMessage, inputElement);
            return false;
        }

        // Apply the text update across all days if recurring, otherwise update the single item
        if (item.groupId) {
            Object.values(appData).forEach(dayData => {
                dayData[arrayKey]?.forEach(existingItem => {
                    if (existingItem.groupId === item.groupId) {
                        existingItem.text = updatedText;
                    }
                });
            });
        } else {
            item.text = updatedText;
        }

        saveAppData();
        return true;
    }

    // =========================================================================
    // 5. ITEM DELETION MANAGEMENT
    // =========================================================================

    /**
     * Handles the delete button click. Deletes single items immediately,
     * but opens a confirmation popup if the item is part of a recurring series.
     */
    function requestRemoval(type, dateStr, item) {
        // Delete immediately if the item is standard and does not repeat
        if (!item.groupId) {
            executeRemoval(type, dateStr, item, 'once');
            return;
        }

        // Save reference to the item and open the modal for recurring options
        itemPendingRemoval = {type, dateStr, item};
        customModal.classList.add('show');
    }

    /**
     * Removes the task or habit from memory.
     * Supports: 'once' deletes from current day only or 'all' deletes every linked recurring item.
     */
    function executeRemoval(type, dateStr, item, scope) {
        if (scope === 'once') {
            // Filter out the specific item from the selected day only
            if (type === 'task') {
                appData[dateStr].tasks = appData[dateStr].tasks.filter(t => t.id !== item.id);
            } else {
                appData[dateStr].habits = appData[dateStr].habits.filter(h => h.id !== item.id);
            }
        } else if (scope === 'all') {
            // Loop through all database records and erase every item with the same group ID
            Object.keys(appData).forEach(d => {
                if (type === 'task' && appData[d].tasks) {
                    appData[d].tasks = appData[d].tasks.filter(t => t.groupId !== item.groupId);
                } else if (type === 'habit' && appData[d].habits) {
                    appData[d].habits = appData[d].habits.filter(h => h.groupId !== item.groupId);
                }
            });
        }

        // Commit changes to localStorage and refresh the updated list on the UI
        saveAppData();
        if (type === 'task') renderTasks(); else renderHabits();
    }

    // Click events for the delete confirmation popup buttons
    modalBtnOnlyToday.addEventListener('click', () => {
        if (itemPendingRemoval) executeRemoval(itemPendingRemoval.type, itemPendingRemoval.dateStr, itemPendingRemoval.item, 'once');
        closeModal();
    });
    modalBtnAll.addEventListener('click', () => {
        if (itemPendingRemoval) executeRemoval(itemPendingRemoval.type, itemPendingRemoval.dateStr, itemPendingRemoval.item, 'all');
        closeModal();
    });
    modalBtnCancel.addEventListener('click', closeModal);

    // Closes the delete popup and clears the temporary item memory
    function closeModal() {
        customModal.classList.remove('show');
        itemPendingRemoval = null;
    }

    // =========================================================================
    // 6. DAILY QUOTE MANAGEMENT
    // =========================================================================

    /**
     * Fetches an inspirational quote from an online API based on the selected date.
     * Cancels any previous pending request if the user switches days rapidly,
     * and falls back to a default quote if the internet network fails.
     */
    async function fetchQuoteForDate(dateStr) {
        // Cancel the previous internet request if the user is clicking through days too fast
        if (quoteRequestController) {
            quoteRequestController.abort();
        }
        quoteRequestController = new AbortController();

        // Reset the UI text fields to a loading state
        quoteText.textContent = "Fetching inspiration...";
        quoteAuthor.textContent = "";

        // Convert the date string into a unique ID to get a specific quote for each day
        const dateObj = new Date(dateStr);
        const daysSinceEpoch = Math.floor(dateObj.getTime() / (1000 * 60 * 60 * 24));
        const quoteId = (daysSinceEpoch % 1454) + 1;

        try {
            // Send the request to the online quotes server
            const response = await fetch(`https://dummyjson.com/quotes/${quoteId}`, {
                signal: quoteRequestController.signal
            });
            if (!response.ok) throw new Error('Network error');
            const data = await response.json();

            // Stop if the user has already moved away to a different day during the download
            if (dateStr !== currentSelectedDate) return;

            // Display the downloaded quote and its author
            quoteText.textContent = `"${data.quote}"`;
            quoteAuthor.textContent = `- ${data.author}`;
        } catch (error) {
            // Silently exit if the request was aborted by switching days
            if (error.name === 'AbortError') return;
            // Stop if the user has moved to a different day during the failed request
            if (dateStr !== currentSelectedDate) return;

            // Load the hardcoded backup quote if there is no internet connection
            quoteText.textContent = '"Focus on being productive instead of busy."';
            quoteAuthor.textContent = "- Tim Ferriss";
        }
    }

    // =========================================================================
    // 7. WEEKLY CALENDAR & TIMELINE MANAGEMENT
    // =========================================================================
    /**
     * Builds the 7-day layout for the calendar section.
     * Calculates dates based on the active week offset and renders the timeline items.
     */
    function generateWeek() {

        // Calculate target date relative to the navigated week offset
        const today = new Date();
        const targetDate = new Date(today);
        targetDate.setDate(today.getDate() + (weekOffset * 7));

        // Force Monday as the starting point of the selected week layout
        const dayOfWeek = targetDate.getDay() === 0 ? 7 : targetDate.getDay();
        const startOfWeek = new Date(targetDate);
        startOfWeek.setDate(targetDate.getDate() - dayOfWeek + 1);

        const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        weeklyTimeline.innerHTML = '';

        weekTitle.classList.remove('week-title--current', 'week-title--near', 'week-title--range');

        // Update main calendar heading and hide/show the "Back to Today" button
        if (weekOffset === 0) {
            weekTitle.textContent = "This Week 📅";
            weekTitle.classList.add('week-title--current');
            backToTodayBtn.classList.add('is-hidden');
        } else if (weekOffset === -1) {
            weekTitle.textContent = "Previous Week";
            weekTitle.classList.add('week-title--near');
            backToTodayBtn.classList.remove('is-hidden');
        } else if (weekOffset === 1) {
            weekTitle.textContent = "Next Week";
            weekTitle.classList.add('week-title--near');
            backToTodayBtn.classList.remove('is-hidden');
        } else {
            const endOfWeek = new Date(startOfWeek);
            endOfWeek.setDate(startOfWeek.getDate() + 6);
            const formatShort = (d) => d.toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
            weekTitle.textContent = `${formatShort(startOfWeek)} - ${formatShort(endOfWeek)}`;
            weekTitle.classList.add('week-title--range');
            backToTodayBtn.classList.remove('is-hidden');
        }

        // Loop through all 7 days, build HTML list elements and append to timeline
        for (let i = 0; i < 7; i++) {
            const d = new Date(startOfWeek);
            d.setDate(startOfWeek.getDate() + i);
            const dateStr = formatDate(d);

            const li = document.createElement('li');
            li.className = 'timeline-item';
            li.dataset.date = dateStr;
            const displayDate = d.toLocaleDateString('en-US', {month: 'short', day: 'numeric'});

            // Visually highlight the item matching real-world today
            if (dateStr === formatDate(today)) li.classList.add('today');

            li.innerHTML = `${days[i]} <span class="timeline-date">${displayDate}</span>`;
            li.addEventListener('click', () => switchDate(dateStr, days[i]));
            weeklyTimeline.appendChild(li);
        }

        // Auto-select active day
        if (weekOffset === 0) {
            switchDate(formatDate(today), days[dayOfWeek - 1]);
        } else {
            switchDate(formatDate(startOfWeek), 'Monday');
        }
    }

    /**
     * Changes the active planner day.
     * Reloads all daily logs, text boxes and tasks for the newly clicked date.
     */
    function switchDate(dateStr, dayName) {
        currentSelectedDate = dateStr;
        initDataForDate(dateStr);

        // Toggle active class visually on the selected timeline item
        document.querySelectorAll('.timeline-item').forEach(el => {
            el.classList.toggle('active', el.dataset.date === dateStr);
        });
        todoTitle.textContent = `${dayName} To do list`;

        // Load saved strings into text inputs and reset unsaved indicators
        notesInput.value = appData[dateStr].notes || '';
        rememberInput.value = appData[dateStr].remember || '';
        notesInput.classList.remove('is-dirty', 'is-saved');
        rememberInput.classList.remove('is-dirty', 'is-saved');

        // Trigger sequential re-renders for every widget on the screen
        resetEmojiInput();
        renderTasks();
        renderHabits();
        renderMoods();
        renderAppointments();
        fetchQuoteForDate(dateStr);
    }

    // Arrow click listeners to change weeks or jump back to current date
    prevWeekBtn.addEventListener('click', () => {
        weekOffset--;
        generateWeek();
    });
    nextWeekBtn.addEventListener('click', () => {
        weekOffset++;
        generateWeek();
    });
    backToTodayBtn.addEventListener('click', () => {
        weekOffset = 0;
        generateWeek();
    });

    // =========================================================================
    // 8. APPOINTMENTS MANAGEMENT
    // =========================================================================

    /**
     * Renders the sorted list of appointments for the active date.
     * Creates the text and delete button elements dynamically for each entry.
     */
    function renderAppointments() {
        appointmentList.innerHTML = '';
        const apps = appData[currentSelectedDate].appointments || [];

        // Sort appointments chronologically by their scheduled time string
        apps.sort((a, b) => a.time.localeCompare(b.time));

        apps.forEach(app => {
            const li = document.createElement('li');
            li.className = 'appointment-item';

            const timeSpan = document.createElement('span');
            timeSpan.className = 'appointment-time';
            timeSpan.textContent = app.time;

            const textSpan = document.createElement('span');
            textSpan.className = 'appointment-text';
            textSpan.textContent = app.text;

            const rmvBtn = document.createElement('button');
            rmvBtn.className = 'appointment-remove';
            rmvBtn.innerHTML = '✖';

            // Remove the clicked appointment immediately and update local storage
            rmvBtn.addEventListener('click', () => {
                appData[currentSelectedDate].appointments = apps.filter(a => a.id !== app.id);
                saveAppData();
                renderAppointments();
            });

            li.appendChild(timeSpan);
            li.appendChild(textSpan);
            li.appendChild(rmvBtn);
            appointmentList.appendChild(li);
        });
    }

    /**
     * Validates inputs and stores a new scheduled appointment.
     * Prevents creation if fields are empty or if an exact time duplicate exists.
     */
    function addAppointment() {
        const time = appointmentTime.value;
        const text = appointmentText.value.trim();

        // Check if either the time selector or description text is empty
        if (!time || !text) {
            showNotification("Please fill in both time and description!", appointmentText);
            return;
        }

        // Check if a meeting with the identical text and time is already present
        const isDup = appData[currentSelectedDate].appointments.some(a => a.time === time && a.text.toLowerCase() === text.toLowerCase());
        if (isDup) {
            showNotification("This appointment already exists!", appointmentText);
            return;
        }

        // Push the valid appointment item into the database array
        appData[currentSelectedDate].appointments.push({id: getUniqueId(), time: time, text: text});
        saveAppData();
        appointmentTime.value = '';
        appointmentText.value = '';
        renderAppointments();
    }

    // Keydown listeners to allow submission by pressing the Enter key
    appointmentText.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') addAppointment();
    });
    appointmentTime.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') addAppointment();
    });

    // =========================================================================
    // 9. TASK MANAGEMENT
    // =========================================================================

    /**
     * Iterates through the active day's tasks to separate and render them.
     * Builds checking, inline editing, and deletion controls dynamically for each item.
     */
    function renderTasks() {
        pendingTaskList.innerHTML = '';
        completedTaskList.innerHTML = '';
        let pendingCount = 0;
        let completedCount = 0;
        const tasks = appData[currentSelectedDate].tasks;

        tasks.forEach((task) => {
            const li = document.createElement("li");
            li.className = "task-item";
            if (task.completed) li.classList.add("completed");

            // Create the checkbox and listen for checked status changes
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.className = "task-checkbox";
            checkbox.checked = task.completed;
            checkbox.addEventListener("change", () => {
                task.completed = checkbox.checked;
                saveAppData();
                renderTasks();
            });

            const taskText = document.createElement("span");
            taskText.textContent = task.text;
            taskText.className = "task-text";

            // Setup the inline editing input box when the edit button is clicked
            const editBtn = document.createElement("button");
            editBtn.textContent = "Edit";
            editBtn.className = "edit-btn";
            editBtn.addEventListener("click", () => {
                const editInput = document.createElement("input");
                editInput.type = "text";
                editInput.value = task.text;
                editInput.className = "edit-input";
                li.replaceChild(editInput, taskText);
                editInput.focus();
                editBtn.textContent = "Save";

                const saveChanges = () => {
                    const success = updateRecurringItemText({
                        type: 'task', item: task, updatedText: editInput.value.trim(), inputElement: editInput
                    });
                    if (success) renderTasks();
                };

                editBtn.onclick = saveChanges;
                editInput.addEventListener("keydown", (e) => {
                    if (e.key === 'Enter') saveChanges();
                });
            });

            const removeBtn = document.createElement("button");
            removeBtn.textContent = "Remove";
            removeBtn.className = "remove-btn";
            removeBtn.addEventListener("click", () => requestRemoval('task', currentSelectedDate, task));

            li.appendChild(checkbox);
            li.appendChild(taskText);
            li.appendChild(editBtn);
            li.appendChild(removeBtn);

            // Sort the built task element into the correct DOM list box
            if (task.completed) {
                completedTaskList.appendChild(li);
                completedCount++;
            } else {
                pendingTaskList.appendChild(li);
                pendingCount++;
            }
        });

        // Write the final calculated sums into the counter nodes
        pendingCountElement.textContent = pendingCount;
        completedCountElement.textContent = completedCount;
    }

    /**
     * Validates the task input field and opens the recurrence selector popup modal.
     */
    function triggerAddTask() {
        const text = taskInput.value.trim();
        if (text === "") return;
        if (appData[currentSelectedDate].tasks.some(t => t.text.toLowerCase() === text.toLowerCase())) {
            showNotification("This task has already been added!", taskInput);
            return;
        }
        pendingTaskText = text;
        addTaskModal.classList.add('show');
    }

    // Input entry click and keydown event targets
    addTaskButton.addEventListener('click', triggerAddTask);
    taskInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') triggerAddTask();
    });

    // Recurrence selection modal buttons for setting up scope parameters
    modalBtnAddTaskOnce.addEventListener('click', () => addRecurringEntity('task', pendingTaskText, 'once', taskInput, addTaskModal));
    modalBtnAddTaskWeek.addEventListener('click', () => addRecurringEntity('task', pendingTaskText, 'this_week', taskInput, addTaskModal));
    modalBtnAddTaskEveryday.addEventListener('click', () => addRecurringEntity('task', pendingTaskText, 'everyday', taskInput, addTaskModal));
    modalBtnCancelAddTask.addEventListener('click', () => {
        pendingTaskText = '';
        addTaskModal.classList.remove('show');
    });

    // =========================================================================
    // 10. HABIT MANAGEMENT
    // =========================================================================

    /**
     * Builds and displays the list of habits for the active calendar date.
     * Creates validation checkboxes, text wrappers and action buttons dynamically.
     */
    function renderHabits() {
        // Clear the current list in the HTML interface to avoid stacking old elements
        habitList.innerHTML = '';
        const habits = appData[currentSelectedDate].habits || [];

        habits.forEach(habit => {
            // Create the main container row for a single habit item
            const li = document.createElement('li');
            li.className = 'habit-item';

            // Create the checkbox and set its checked state from memory
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'task-checkbox';
            checkbox.checked = habit.completed;

            // Listen for checkmark changes to instantly update the object status and save it
            checkbox.addEventListener('change', () => {
                habit.completed = checkbox.checked;
                saveAppData();
            });

            // Create the text element to display the name of the habit
            const span = document.createElement('span');
            span.className = 'habit-text';
            span.textContent = habit.text;

            // Create the edit button which toggles the inline text input field
            const editBtn = document.createElement("button");
            editBtn.textContent = "Edit";
            editBtn.className = "edit-btn habit-edit-btn";

            editBtn.addEventListener("click", () => {
                // Build a temporary input box and fill it with the current habit name
                const editInput = document.createElement("input");
                editInput.type = "text";
                editInput.value = habit.text;
                editInput.className = "edit-input";

                // Swap the static text span with the editable input field inside the row
                li.replaceChild(editInput, span);
                editInput.focus();

                // Change the button text to signal that the next click will commit changes
                editBtn.textContent = "Save";

                // Define the internal logic used to validate and submit the modified name
                const saveChanges = () => {
                    const success = updateRecurringItemText({
                        type: 'habit', item: habit, updatedText: editInput.value.trim(), inputElement: editInput
                    });
                    // Reload the entire grid only if the update was successful and had no duplicates
                    if (success) renderHabits();
                };

                // Override the button click function to run our saving logic instead of reopening the input
                editBtn.onclick = saveChanges;

                // Allow the user to press Enter on their keyboard to save directly without using the mouse
                editInput.addEventListener("keydown", (e) => {
                    if (e.key === 'Enter') saveChanges();
                });
            });

            // Create the removal button and attach the generic deletion modal trigger
            const rmvBtn = document.createElement('button');
            rmvBtn.className = 'habit-remove';
            rmvBtn.innerHTML = '✖';
            rmvBtn.addEventListener('click', () => requestRemoval('habit', currentSelectedDate, habit));

            // Assemble the row elements in correct order and inject them into the DOM tree
            li.appendChild(checkbox);
            li.appendChild(span);
            li.appendChild(editBtn);
            li.appendChild(rmvBtn);
            habitList.appendChild(li);
        });
    }

    /**
     * Checks if the typed habit is valid and opens the popup to choose how often it repeats.
     */
    function triggerAddHabit() {
        const text = newHabitInput.value.trim();

        // Stop processing if the input field is empty or contains only spaces
        if (text === "") return;

        // Prevent creating a new habit if an identical name is already registered for today
        if (appData[currentSelectedDate].habits.some(h => h.text.toLowerCase() === text.toLowerCase())) {
            showNotification("This habit already exists!", newHabitInput);
            return;
        }

        // Store the text temporarily and open the selection popup for repeat frequencies
        pendingHabitText = text;
        addHabitModal.classList.add('show');
    }

    // Global click and keydown event targets to catch submissions from the main input area
    addHabitBtn.addEventListener('click', triggerAddHabit);
    newHabitInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') triggerAddHabit();
    });

    // Event attachments for the interval choices popup buttons to determine recurrence scope
    modalBtnAddOnce.addEventListener('click', () => addRecurringEntity('habit', pendingHabitText, 'once', newHabitInput, addHabitModal));
    modalBtnAddWeek.addEventListener('click', () => addRecurringEntity('habit', pendingHabitText, 'this_week', newHabitInput, addHabitModal));
    modalBtnAddEveryday.addEventListener('click', () => addRecurringEntity('habit', pendingHabitText, 'everyday', newHabitInput, addHabitModal));

    // Cancel button listener to reset the temporary text cache and hide the popup dialog
    modalBtnCancelAdd.addEventListener('click', () => {
        pendingHabitText = '';
        addHabitModal.classList.remove('show');
    });


    // =========================================================================
    // 11. MOOD TRACKING & EMOJI MANAGEMENT
    // =========================================================================

    /**
     * Builds and displays the interactive emoji list for tracking daily moods.
     * Sets up drag-and-drop sorting, selection clicks and standard delete buttons.
     */
    function renderMoods() {
        // Clear the container to rebuild it fresh and avoid duplication bugs
        moodContainer.innerHTML = '';
        const currentMood = appData[currentSelectedDate].mood;

        customEmojis.forEach((emoji) => {
            // Create a wrapper block for each emoji so we can attach drag-and-drop events
            const wrapper = document.createElement('div');
            wrapper.className = 'mood-wrapper';
            wrapper.draggable = true;

            // Save the value of the emoji when the user starts dragging it
            wrapper.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData('text/plain', emoji);
                wrapper.classList.add('dragging');
            });

            // Remove the visual style when the drag actions ends
            wrapper.addEventListener('dragend', () => wrapper.classList.remove('dragging'));

            // Necessary event rule to allow elements to be dropped on top of this row
            wrapper.addEventListener('dragover', (e) => e.preventDefault());

            // Catch the dropped emoji, swap positions inside the array and save
            wrapper.addEventListener('drop', (e) => {
                e.preventDefault();
                const draggedEmoji = e.dataTransfer.getData('text/plain');

                // Check if the dropped emoji is different from the target spot
                if (draggedEmoji && draggedEmoji !== emoji) {
                    const fromIndex = customEmojis.indexOf(draggedEmoji);
                    const toIndex = customEmojis.indexOf(emoji);

                    // Rearrange the customEmojis array indexes
                    if (fromIndex !== -1 && toIndex !== -1) {
                        customEmojis.splice(fromIndex, 1);
                        customEmojis.splice(toIndex, 0, draggedEmoji);
                        saveCustomEmojis();
                        renderMoods();
                    }
                }
            });

            // Create the clickable emoji element itself
            const span = document.createElement('span');
            span.className = 'mood-btn';
            span.textContent = emoji;

            // Add a visual 'selected' border if this emoji is saved as today's mood
            if (currentMood === emoji) span.classList.add('selected');

            // Listen for clicks to select the emoji or deselect it if clicked again
            span.addEventListener('click', () => {
                appData[currentSelectedDate].mood = (appData[currentSelectedDate].mood === emoji) ? '' : emoji;
                saveAppData();
                renderMoods();
            });

            wrapper.appendChild(span);

            // Create the small internal '✖' button to delete a custom emoji
            const delBtn = document.createElement('button');
            delBtn.className = 'delete-emoji-btn';
            delBtn.innerHTML = '✖';

            delBtn.addEventListener('click', (e) => {
                // Prevent a bug where clicking '✖' to delete the emoji also accidentally selects it as today's mood
                e.stopPropagation();

                // Remove the deleted emoji from the saved list
                customEmojis = customEmojis.filter(em => em !== emoji);
                saveCustomEmojis();

                // Clear today's mood if it matches the deleted emoji
                if (appData[currentSelectedDate].mood === emoji) {
                    appData[currentSelectedDate].mood = '';
                    saveAppData();
                }
                renderMoods();
            });

            wrapper.appendChild(delBtn);
            moodContainer.appendChild(wrapper);
        });
    }

    /**
     * Closes the emoji input field and brings back the add button.
     */
    function resetEmojiInput() {
        newEmojiInput.value = '';
        emojiInputContainer.classList.add('is-hidden');
        addEmojiBtn.classList.remove('is-hidden');
    }

    // Replaces the add button with the emoji input field
    addEmojiBtn.addEventListener('click', () => {
        addEmojiBtn.classList.add('is-hidden');
        emojiInputContainer.classList.remove('is-hidden');
        newEmojiInput.focus();
    });

    // Validates and saves the new emoji when Enter is pressed
    newEmojiInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            const text = newEmojiInput.value.trim();

            // Hide the input if the user pressed Enter on an empty text box
            if (text === '') {
                resetEmojiInput();
                return;
            }

            // Special tool to split strings by complex characters (essential for counting combined emojis correctly)
            const segmenter = new Intl.Segmenter('en', {granularity: 'grapheme'});
            const chars = [...segmenter.segment(text)].map(s => s.segment);

            // Error if the user typed more than one character or one single emoji
            if (chars.length > 1) {
                showNotification("Please use only one emoji!", newEmojiInput);
                return;
            }

            const newEmoji = chars[0];

            // Error if this identical emoji is already saved in the selector list
            if (customEmojis.includes(newEmoji)) {
                showNotification("This emoji has already been added!", newEmojiInput);
                return;
            }

            // Save the new emoji and reset the UI
            customEmojis.push(newEmoji);
            saveCustomEmojis();
            renderMoods();
            resetEmojiInput();
        }
    });

    // Automatically hide the text field if the user clicks away from it while it is empty
    newEmojiInput.addEventListener('blur', () => {
        if (newEmojiInput.value.trim() === '') resetEmojiInput();
    });

    // =========================================================================
    // 12. TEXTAREA AUTO SAVE
    // =========================================================================

    /**
     * Delays saving text input until the user stops typing for three seconds or leaves the page
     */
    const attachSave = (element, key) => {
        let timeoutId;
        let latestValue = element.value;
        let latestDate = currentSelectedDate;

        const flush = () => {
            clearTimeout(timeoutId);

            if (!latestDate || !appData[latestDate]) return;

            // Update memory only when new text differs from the currently stored text
            if (appData[latestDate][key] !== latestValue) {
                appData[latestDate][key] = latestValue;
                saveAppData();
            }

            // Update CSS classes to show the user that their text is completely saved
            element.classList.remove('is-dirty');
            element.classList.add('is-saved');
        };

        element.addEventListener('input', (event) => {
            latestValue = event.target.value;
            latestDate = currentSelectedDate;

            element.classList.add('is-dirty');
            element.classList.remove('is-saved');

            // Reset the three seconds countdown every time a new character is typed
            clearTimeout(timeoutId);
            timeoutId = setTimeout(flush, 3000);
        });

        // Force immediate saving when the user closes the application or switches tabs
        element.addEventListener('blur', flush);
        window.addEventListener('pagehide', flush);

        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') flush();
        });
    };

    // Initialize automatic saving for the daily notes and reminders
    if (notesInput && rememberInput) {
        attachSave(notesInput, 'notes');
        attachSave(rememberInput, 'remember');
    }

    // =========================================================================
    // 13. APP INITIALIZATION
    // =========================================================================

    // Render the initial weekly calendar view
    generateWeek();
});