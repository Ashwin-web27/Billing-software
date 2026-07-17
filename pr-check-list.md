# 🚀 Pre-PR Developer Checklist

### 💡 Pull Request Policy
You can create a Pull Request whenever you want to. However, in order for a PR to be reviewed and merged into `main`, the PR **must** be in the **Ready for Review** state. PRs in any other state (like Draft) will not be reviewed by the lead or manager. 

To move your PR into the **Ready for Review** state, you must complete the following checklist first.

---

### 1. Sync Your Branch with Latest Main
You must bring your feature branch up-to-date with the latest code on `main` using a Git rebase. Run these commands in your terminal:

```bash
# 1. Fetch the latest code from the remote server
git checkout main
git pull origin main

# 2. Switch back to your feature branch
git checkout your-feature-branch-name

# 3. Replay your feature commits on top of the latest main
git rebase main

# 4. Force-push the updated history to your Pull Request
git push origin your-feature-branch-name --force-with-lease
```
*(Note: If the rebase pauses due to code conflicts, resolve them in your editor, run `git add .`, and then run `git rebase --continue` to finish).*

---

### 2. Verify Your PR File Diff
Go to the **"Files Changed"** tab on your Pull Request in GitHub/GitLab and review every line of code. 
* Ensure the PR shows **only** the exact changes related to your specific feature. 
* Remove any temporary debugging code, accidental whitespace changes, or unrelated file modifications before proceeding.

---

### 3. Test the Application
Run this updated feature branch locally on your machine and thoroughly test the application:
* Verify that the new features you introduced work completely fine.
* Perform a sanity check on surrounding areas to ensure your changes did not break any existing functionality.

---

### 4. Update Deployment Documentation
**This step is mandatory for all PRs, regardless of whether your changes include environment variables or database migrations.** 
* Open the **`deployment.md`** file in the root directory.
* Document the specific steps required to safely deploy and verify this feature in production.
* **Always include explicit rollback steps** explaining how to safely revert the deployment if something goes wrong in production.

---

### 5. Request a Review
Once you are done with the above four checks and all looks good:
* Move your Pull Request into the **Ready for Review** state.
* Post a message in the team **group chat**.
* Ask your **lead / manager** explicitly to review your PR, and include the direct link to the PR.
