## Web UI (Backoffice Dashboard) Features & User Experience

The Backoffice Dashboard provides a professional, intuitive web interface for monitoring and managing your `@infected/infected` MCP Server. Designed with a clean, dark theme powered by **Tailwind CSS**, it ensures a responsive and visually appealing experience across various devices. The focus is on clarity, real-time insights, and easy access to critical server operations.

### High-Level Overview & Aesthetic

Upon opening the web UI (`http://localhost:<BACKOFFICE_PORT>`), the user is greeted by a **modern, dark-themed dashboard**. The aesthetic is clean and functional, utilizing subtle shadows, rounded corners, and a carefully chosen typography for readability. Key information is presented in distinct **card-like widgets**, ensuring logical separation and easy scanning. The layout is **responsive**, adapting gracefully from large desktop monitors to tablets and mobile devices.

### User Experience & Navigation (Example Journey)

Let's walk through a user's typical interaction:

1.  **Initial Load: The Dashboard Overview**
    *   **User Action**: The user opens their web browser and navigates to `http://localhost:3030` (or the configured Backoffice port).
    *   **User Sees**:
        *   A prominent header: "Infected MCP Server Dashboard" in a clear, bold font.
        *   The main content area, organized into a responsive grid of cards.
        *   A **"Server Status"** card (top-left) displaying:
            *   Overall status (e.g., "OK").
            *   Main server transport (e.g., "HTTP").
            *   Main server port (e.g., "3000").
            *   Uptime (e.g., "5h 23m 15s").
        *   An **"Active Processes"** card (top-middle) showing a dynamically updating list of currently executing commands, including their ID, command string, and PID. Initially, this might show "No active processes."
        *   A **"Configuration Summary"** card (top-right) providing a quick glance at key server settings:
            *   Auth Enabled (e.g., "Disabled").
            *   Permissions Policy (e.g., "allow").
            *   Hot Reload (e.g., "Enabled").
            *   Caching (e.g., "Enabled").
            *   LLM Security (e.g., "Disabled").
        *   A **"Recent Logs"** card (spanning the bottom width) with a `pre` formatted text area, initially showing a placeholder message about real-time logs.

2.  **Monitoring Active Operations**
    *   **User Action**: The user initiates a `shell_execute` command via an MCP client.
    *   **User Sees**: Almost instantly, the "Active Processes" card updates. A new list item appears, showing the ID, the command being run (e.g., `[0a1b2c3d] long_running_script.sh (PID: 12345)`). The list might animate subtly or highlight new entries.
    *   **User Action**: The command finishes, or another agent starts a new task.
    *   **User Sees**: The "Active Processes" list updates again. The completed command disappears, and any new ones appear. The "Server Status" uptime continuously updates.

3.  **Exploring Configuration**
    *   **User Action**: The user wants to quickly check if API Key authentication is active or what the default permission policy is.
    *   **User Sees**: The "Configuration Summary" card directly displays these values without needing to navigate anywhere else. The labels are clear, and the status (Enabled/Disabled, allow/deny) is immediately visible.

4.  **Deep Dive into Processes and History (Future Navigation)**
    *   *(Current UI has direct API access for these, but a future navigation/detail view would work like this:)*
    *   **User Action**: The user notices a command in "Active Processes" and wants more details or to see past executions.
    *   **User Sees**: A hypothetical sidebar or top-level navigation (currently planned for future expansion) could offer links to "Processes," "History," "Terminals," "Logs," etc.
    *   **User Clicks**: On a "Processes" link.
    *   **User Sees**: A dedicated page with a sortable, filterable table of all active and completed command executions. Each row would have details like `execution_id`, `command`, `status`, `duration`, `started_at`.
    *   **User Clicks**: On an `execution_id` to view details.
    *   **User Sees**: A modal or new page showing all details of that execution, including full stdout/stderr output (potentially scrollable), exit code, associated files, and timestamps. There might be a "Kill Process" button for active processes.

5.  **Viewing Terminal Output (Future)**
    *   **User Action**: The user is running an interactive process in a pseudo-terminal.
    *   **User Sees**: A "Terminal Sessions" view (future development) showing a list of active terminals. Clicking on one would open a real-time console view, streaming output directly from the terminal via SSE.

### Visual Design Principles

*   **Color Palette**: Primarily dark grays (`bg-gray-900`, `bg-gray-800`, `bg-gray-700`) provide a modern, low-contrast background, reducing eye strain. Accent colors like `text-blue-400` and `text-blue-300` (for headings) provide clear visual hierarchy and a touch of vibrancy without being distracting. Success messages would use green (`text-green-400`), warnings yellow (`text-yellow-400`), and errors red (`text-red-400`).
*   **Typography**: Clean, sans-serif fonts (default `font-sans` from Tailwind) for readability. `font-bold` and `font-semibold` are used for emphasis.
*   **Spacing & Layout**: Consistent padding (`p-4`, `p-6`) and margins (`mb-4`, `space-y-2`) ensure elements are well-separated and easy to read. Grid and flexbox layouts (`grid`, `gap-6`, `flex`, `items-center`, `justify-between`) create an organized and responsive structure.
*   **Interactivity**: Hover effects (`hover:shadow-2xl`) provide subtle visual feedback on clickable or important elements.
*   **Icons**: While not directly implemented in the static HTML/CSS, the intent is to use relevant icons (e.g., from Font Awesome or Heroicons) to enhance readability and quick comprehension of status or actions.

This refined UI/UX aims to make the Backoffice Dashboard a powerful, pleasant, and easy-to-use tool for managing the `@infected/infected` MCP Server.