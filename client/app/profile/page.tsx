import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ProfileSkeleton } from "@/app/skeleton";
import axios from "axios";
import { redirect } from "next/navigation";
import { backend, bearer, requireUser } from "@/lib/auth-server";
import { amount, dateLabel, minorAmount, money, record, text, unwrap } from "@/lib/dashboard";
import { destinationItems } from "@/lib/destination-data";
import { CopyAccountValue } from "../copy-account-value";
import dashboard from "../dashboard/dashboard.module.css";
import { ProfileDialog } from "../dashboard/profile-dialog";
import { PersonalDetails } from "./personal-details";
import { ProfileAvatar } from "./profile-avatar";
import { NotificationControls, PasswordControls, PhotoControls } from "./settings-controls";
import { notificationSettings } from "@/lib/profile-settings";
import styles from "./profile.module.css";

export default function ProfilePage() {
  return <Suspense fallback={<ProfileSkeleton />}><ProfileContent /></Suspense>;
}

async function ProfileContent() {
  const { token, data } = await requireUser();
  const load = async (path: string) => {
    try {
      return unwrap((await backend.get<unknown>(path, { headers: bearer(token) })).data);
    } catch (problem) {
      if (axios.isAxiosError(problem) && problem.response?.status === 401) redirect("/api/auth/expired");
      return null;
    }
  };
  const [profileData, salaryAccount, walletData, preferenceData] = await Promise.all([
    load("/api/v1/users/me/profile"), load("/api/v1/salary-account"), load("/api/v1/wallets"),
    load("/api/v1/users/me/notification-preferences"),
  ]);
  const profile = record(profileData);
  const user = { ...record(data.user ?? data), ...record(profile.user ?? profile) };
  const photo = text(({ ...user, ...profile, ...record(profile.user) }).profileImageUrl);
  const preferences = notificationSettings.safeParse(record(preferenceData).preferences ?? preferenceData);
  const account = { ...record(salaryAccount), ...record(profile.accountDetails ?? profile.salaryAccount) };
  const funding = record(account.fundingAccount ?? account.virtualAccount);
  const income = record(profile.income);
  const wallets = destinationItems(walletData, "wallets").slice(0, 3);
  const firstName = text(user.firstName);
  const lastName = text(user.lastName);
  const fullName = text(user.fullName) ?? ([firstName, lastName].filter(Boolean).join(" ") || "Account");
  const tierValue = profile.tier ?? user.tier;
  const tierNumber = amount(tierValue);
  const tier = tierNumber === undefined ? text(tierValue) : `Tier ${tierNumber}`;
  const accountNumber = text(account.accountNumber ?? funding.accountNumber);
  const accountName = text(account.accountName ?? funding.accountName);
  const bankName = text(account.bankName ?? funding.bankName);
  const accountId = text(profile.accountId ?? user.accountId);
  const status = text(user.kycStatus ?? profile.kycStatus ?? record(data.onboarding).kycStatus)?.toLowerCase();
  const namesLocked = user.kycCompleted === true || record(data.onboarding).kycCompleted === true ||
    status === "approved" || status === "verified";
  const currencyCode = text(income.currency ?? account.currency);
  const currency = currencyCode && /^[A-Z]{3}$/.test(currencyCode) ? currencyCode : "NGN";
  const supportEmail = process.env.PAYSPLIT_SUPPORT_EMAIL;

  return <div className={dashboard.page}>
    <header className={dashboard.topbar}>
      <Link href="/dashboard" className={dashboard.brand}><Image src="/auth/0-imgVuesaxBoldForbidden.svg" width={30} height={30} alt="" /> Paysplit</Link>
      <nav className={dashboard.nav} aria-label="Main navigation">
        <Link href="/dashboard">Dashboard</Link><Link href="/transactions">Transactions</Link><Link href="/destination">Destination</Link><Link href="/split-rules">Split Rules</Link>
      </nav>
      <div className={dashboard.utilities}>
        <Link href="/dashboard#activity-search" aria-label="Search activity" className={dashboard.iconControl}><Image src="/kyc/imgSearch.svg" width={20} height={20} alt="" /></Link>
        <span className={dashboard.iconControl}><Image src="/kyc/imgVuesaxLinearNotification.svg" width={20} height={20} alt="" /></span>
        <ProfileDialog firstName={firstName} fullName={fullName} tier={tier} photo={photo}
          accountNumber={accountNumber} accountName={accountName} bankName={bankName} />
      </div>
    </header>
    <main>
      <div className={styles.overview}>
        <h1>Profile &amp; Setting</h1>
        <nav aria-label="Breadcrumb"><Link href="/dashboard">Dashboard</Link> <span aria-hidden="true">/</span> <span aria-current="page">Profile &amp; Setting</span></nav>
      </div>
      <div className={styles.layout}>
        <aside className={styles.sidebar} aria-label="Account overview">
          <section className={styles.member}>
            <div className={styles.memberHeader}>
              <ProfileAvatar url={photo} size={80} />
              <div><h2>{fullName}</h2>{tier && <p className={styles.muted}>{tier}</p>}</div>
            </div>
            <dl className={styles.meta}>
              <div><dt>Account ID:</dt><dd>{accountId ?? "—"}
                {accountId && <CopyAccountValue value={accountId} field="account ID" className={styles.copy}>
                  <Image src="/dashboard/profile-VuesaxBoldCopy.svg" width={24} height={24} alt="" />
                </CopyAccountValue>}
              </dd></div>
              <div><dt>Member since:</dt><dd>{dateLabel(profile.memberSince ?? user.createdAt, { month: "long", year: "numeric" })}</dd></div>
            </dl>
            <PhotoControls hasPhoto={Boolean(photo)} />
          </section>
          <div className={styles.sidePanel}>
            <section><h2>Account Details</h2><dl className={`${styles.card} ${styles.accountDetails}`}>
              <div className={styles.accountNumber}>
                <dt>Account Number:</dt><dd className={styles.number}>{accountNumber ?? "—"}
                  {accountNumber && <CopyAccountValue value={accountNumber} className={styles.copy}>
                    <Image src="/dashboard/profile-VuesaxBoldCopy.svg" width={24} height={24} alt="" />
                  </CopyAccountValue>}
                </dd>
              </div>
              <div><dt>Account Name:</dt><dd>{accountName ?? "—"}</dd></div>
              <div><dt>Bank Name:</dt><dd>{bankName ?? "—"}</dd></div>
            </dl></section>
            <section><h2>Wallets</h2>
              {wallets.length ? <ul className={styles.wallets}>{wallets.map(wallet => {
                const category = wallet.category ?? "";
                const theme = /vacation|travel/i.test(category) ? "travel" : /emergency|health/i.test(category) ? "emergency" : "other";
                const icon = theme === "travel" ? "Airplane" : theme === "emergency" ? "Health" : "Wallet";
                return <li key={wallet.id} data-theme={theme}>
                  <Link href={`/destination?mode=wallet&id=${wallet.id}`} prefetch={false} aria-label={`View wallet ${wallet.name}`}>
                    <span className={styles.walletIcon}><Image src={`/dashboard/VuesaxLinear${icon}.svg`} width={27} height={27} alt="" /></span>
                    <span className={styles.walletLabel}><strong>{wallet.name}</strong>{category && <small>{category}</small>}</span>
                    <span className={styles.walletBalance}>{money(wallet.balance, wallet.currency ?? currency)}</span>
                    <Image src="/dashboard/profile-VuesaxLinearArrowRight.svg" width={20} height={20} alt="" />
                  </Link>
                </li>;
              })}</ul> : <p className={styles.card}>{walletData ? "No wallets yet." : "Wallets are unavailable."}</p>}
            </section>
            <section><h2>Here to help</h2><div className={`${styles.card} ${styles.support}`}>
              <p>Questions about your account? Our support team is available around the clock.</p>
              {supportEmail && <a href={`mailto:${supportEmail}`}>Contact support →</a>}
            </div></section>
          </div>
        </aside>
        <div className={styles.settings}>
          <PersonalDetails details={{
            firstName: firstName ?? "", lastName: lastName ?? "", phoneNumber: text(user.phoneNumber ?? user.phone) ?? "",
          }} email={text(user.email) ?? ""} namesLocked={namesLocked} />
          <section aria-labelledby="income-title"><h2 id="income-title">Salary Income Source</h2>
            <div className={`${styles.card} ${styles.fields}`}>
              <label className={styles.full}>Employer<input value={text(income.employer ?? income.employerName) ?? ""} placeholder="—" readOnly /></label>
              <label>Monthly Salary Amount<span className={styles.inputGroup}>
                <span aria-hidden="true">{currency}</span>
                <input value={money(minorAmount(income.monthlyAmountKobo ?? income.monthlySalaryAmountKobo ?? income.monthlyAmount), currency)} readOnly />
              </span></label>
              <label>Expected Payday Day of Month<input value={amount(income.paydayDayOfMonth ?? income.payday) ?? ""} placeholder="—" readOnly /></label>
            </div>
          </section>
          <section aria-labelledby="notifications-title"><h2 id="notifications-title">Notifications</h2>
            <NotificationControls key={preferences.success ? "loaded" : "unavailable"}
              initial={preferences.success ? preferences.data : null} />
          </section>
          <section aria-labelledby="security-title"><h2 id="security-title">Security</h2>
            <div className={`${styles.card} ${styles.security}`}><div><strong>Password</strong>
              {user.passwordUpdatedAt != null && <p className={styles.muted}>Last updated {dateLabel(user.passwordUpdatedAt)}</p>}</div>
              <PasswordControls />
            </div>
          </section>
        </div>
      </div>
    </main>
  </div>;
}
