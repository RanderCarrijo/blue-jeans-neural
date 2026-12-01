# Blue Jeans Neural

Blue Jeans Neural is a standalone Obsidian plugin that opens a graph of your vault's Markdown notes and their resolved internal links. It complements the Blue Jeans theme.

![Neural mode enabled in a sample Obsidian vault](screenshots/graph.png)

## Installation

In Obsidian, open **Settings → Community plugins → Browse**, search for **Blue Jeans Neural**, then install and enable it. The plugin requires Obsidian 1.15.1 or later.

For manual installation, download `main.js`, `manifest.json`, and `styles.css` from the [latest release](https://github.com/RanderCarrijo/blue-jeans-neural/releases/latest) and place them in `.obsidian/plugins/blue-jeans-neural/` inside your vault. Restart Obsidian and enable the plugin under **Community plugins**.

## Usage

1. Click the orbit icon in the left ribbon to open the neural graph.
2. Neural mode starts enabled. Use the toggle to switch between a static graph and animated pulses, subtle orbital movement, and gradually revealed note titles.
3. Hover over a node to see its title. Drag to pan and scroll to zoom. Select a node to focus on its connections, then use the open-note button to open the note.
4. Search by note name and use the center button to bring it into view. Filter by a folder path relative to the vault root, by a tag such as `#ideas`, or by both.
5. Choose one or two levels of connections and adjust the pulse intensity. Dense graphs display fewer pulses at once.

The plugin pauses animation when the tab is hidden and keeps the graph static when the system's reduced motion preference is enabled. Large vaults display up to 750 of the most connected notes and 3,000 connections. Vault data stays local.

Tested on Obsidian 1.15.1 for desktop.

Rander Carrijo
