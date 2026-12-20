# HN Stack

Read a Hacker News discussion one conversation at a time. Each comment gets the full width of the thread, with a peek at the next sibling on the right. Swipe sideways to change replies and the conversation below follows along.

<p align="center">
  <img src="docs/hn-stack-android.png" width="540" alt="Three stacked Hacker News comments in Firefox on Android, with orange dots marking the selected replies and faded previews on the right.">
</p>

## Install

**Firefox signing is pending.** You can install Chromium now or try Firefox temporarily on [desktop](#firefox-on-desktop) or [Android via USB](#development). Both Firefox file-install options require the signed XPI.

After installing, reload an open discussion or [try the Dropbox launch thread](https://news.ycombinator.com/item?id=8863).

### Chrome, Chromium, Brave and Edge on desktop

1. Download [hn-stack-chromium.zip](https://github.com/smilliken/hn-stack/releases/latest/download/hn-stack-chromium.zip) and extract it into a folder you’ll keep.
2. Open `chrome://extensions`, `brave://extensions` or `edge://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.

To update, replace the files in that folder and click the reload button on the extension card.

### Firefox on Android

For a persistent install, wait for the signed `hn-stack.xpi` to appear in [Releases](https://github.com/smilliken/hn-stack/releases/latest).

1. Download the XPI to your phone.
2. In Firefox, open **Settings → About Firefox**. Tap the Firefox logo five times quickly.
3. Return to **Settings → Install Extension from File**, pick the XPI and confirm.

### Firefox on desktop

For a persistent install, download the signed `hn-stack.xpi` from [Releases](https://github.com/smilliken/hn-stack/releases/latest) when available. If Firefox prompts you to install it, confirm. Otherwise open `about:addons`, click the gear, choose **Install Add-on From File** and select the XPI.

For a temporary install without signing, [download the source ZIP](https://github.com/smilliken/hn-stack/archive/refs/heads/main.zip), extract it, open `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on** and choose `extension/manifest.json`. This lasts until Firefox restarts.

For either Firefox version, install a newer signed XPI the same way to update. No Mozilla account is needed to install it.

## Reading a thread

- The stack starts with the first comment in HN’s order and follows the first reply at each level. It remembers your choices until reload.
- Swipe left or tap the faded preview to see the next sibling. Swipe right to go back. Tap a dot to jump directly to that sibling. The counter shows your position.
- On a keyboard, use ↑ and ↓ to focus a comment and ← and → to change siblings.
- A solid orange dot marks the current comment. Other dots are empty for unseen branches, half-filled for partially read branches and filled when you’ve read the entire branch on this page.
- On a return visit, the preview shows ● for a new comment or ↳ for new descendants. The **[classic]** control beside **favorite** restores HN’s tree.

## Privacy

HN Stack runs on Hacker News item pages. It stores IDs and timestamps locally for 30 days. A comment counts as read when all of its text has been visible, including across multiple scrolls for a long comment. Previews and background tabs don’t count. The extension sends no reading history off your device.

## Development

The extension uses plain JavaScript and CSS.

Run `./package` with Bash, Node.js and zip to generate `dist/chromium/`, the Chromium ZIP and an unsigned Firefox XPI. Both browsers use the same source. The Chromium package omits Firefox-specific manifest settings.

On a Nix host, enable USB debugging on Android and remote debugging via USB in Firefox, authorize the phone, and run `./install-android` with Firefox open. This installs the local build until Firefox restarts.

For maintainers, bump the version in `extension/manifest.json`, run `web-ext lint --source-dir extension`, then submit the unsigned XPI for unlisted signing in the [Mozilla Developer Hub](https://addons.mozilla.org/developers/). With Mozilla API credentials configured, use `web-ext sign --source-dir extension --channel unlisted` instead. Attach the signed file as `hn-stack.xpi` and the Chromium ZIP to the corresponding GitHub release.
