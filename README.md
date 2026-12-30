# HN Stack

Read a Hacker News discussion one conversation at a time. Each comment gets the full width of the thread. Swipe sideways to change replies and the conversation below follows along.

<p align="center">
  <img src="docs/hn-stack-android.png" width="540" alt="Three stacked Hacker News comments in Firefox on Android, with orange dots marking the selected replies and faded previews on the right.">
</p>

## Install

Download the package for your browser from [the latest release](https://github.com/smilliken/hn-stack/releases/latest).

After installing, reload an open discussion or [try the Dropbox launch thread](https://news.ycombinator.com/item?id=8863).

### Chrome, Chromium, Brave and Edge on desktop

1. Download [hn-stack-chromium.zip](https://github.com/smilliken/hn-stack/releases/latest/download/hn-stack-chromium.zip) and extract it into a folder you’ll keep.
2. Open `chrome://extensions`, `brave://extensions` or `edge://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.

To update, replace the files in that folder and click the reload button on the extension card.

### Firefox on Android

1. Download the signed `hn-stack.xpi` from [Releases](https://github.com/smilliken/hn-stack/releases) to your phone.
2. In Firefox, open **Settings → About Firefox**. Tap the Firefox logo five times quickly.
3. Return to **Settings → Install Extension from File**, pick the XPI and confirm.

### Orion on iPhone and iPad (experimental)

Download [hn-stack.xpi](https://github.com/smilliken/hn-stack/releases/latest/download/hn-stack.xpi) to Files. In Orion, enable Firefox extensions under **Settings → Extensions**, then open **••• → Extensions → +** and choose the file. [Orion’s extension support](https://help.kagi.com/orion/browser-extensions/ios-ipados-extensions.html) is in beta. HN Stack hasn’t been tested on iOS yet.

### Firefox on desktop

Download the signed `hn-stack.xpi` from [Releases](https://github.com/smilliken/hn-stack/releases). If Firefox prompts you to install it, confirm. Otherwise open `about:addons`, click the gear, choose **Install Add-on From File** and select the XPI.

For a temporary install without signing, [download the source ZIP](https://github.com/smilliken/hn-stack/archive/refs/heads/main.zip), extract it, open `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on** and choose `extension/manifest.json`. This lasts until Firefox restarts.

For either Firefox version, install a newer signed XPI the same way to update. No Mozilla account is needed to install it.

## Reading a thread

- The stack starts with the first comment in HN’s order and follows the first reply at each level. It remembers your choices until reload.
- Drag left to preview the next sibling or right to preview the previous one. Release to switch, or drag back to where you started to stay on the current comment.
- Tap another dot to jump directly to that sibling. When the dots don’t all fit, a counter shows your position and the total number of siblings.
- Tap **☰** at the right of a stacked comment’s header, or select text within a comment and tap the floating **☰**. The menu shows the actions HN offers, including **undo** for votes you can still change.
- Use **j** (↓) and **k** (↑) to move down and up the stack. Use **h** (←) and **l** (→) to switch to the previous and next sibling.
- A solid orange dot marks the current comment. Other dots are empty for unseen branches, half-filled for partially read branches and filled when you’ve read the entire branch on this page.
- On a return visit, the preview shows ● for a new comment or ↳ for new descendants.
- Choose **tree** beside the comment count to restore HN’s layout or **stack** to switch back. Brackets mark the current view. Your choice applies to other threads and survives reloads.
- Tap **☰** beside the story title for voting, favorites and other story actions. Choose **reply** to open the story’s editor on a separate page. To respond to a stacked comment, choose **reply** in that comment’s **☰** menu.
- While zoomed in, drag sideways to pan. Zoom back out to swipe between replies.

## Privacy

HN Stack runs on Hacker News item pages. It saves your view preference locally and keeps IDs and timestamps for 30 days. A comment counts as read when all of its text has been visible, including across multiple scrolls for a long comment. Previews and background tabs don’t count. The extension sends no reading history off your device.

## Development

The extension uses plain JavaScript and CSS.

Run `./package` with Bash, Node.js and zip to generate `dist/chromium/`, the Chromium ZIP and an unsigned Firefox XPI. Both browsers use the same source. The Chromium package omits Firefox-specific manifest settings.

On a Nix host, enable USB debugging on Android and remote debugging via USB in Firefox, authorize the phone, and run `./install-android` with Firefox open. This installs the local build until Firefox restarts.

For maintainers, bump the version in `extension/manifest.json`, run `web-ext lint --source-dir extension`, then submit the unsigned XPI for unlisted signing in the [Mozilla Developer Hub](https://addons.mozilla.org/developers/). With Mozilla API credentials configured, use `web-ext sign --source-dir extension --channel unlisted` instead. Attach the signed file as `hn-stack.xpi` and the Chromium ZIP to the corresponding GitHub release.
