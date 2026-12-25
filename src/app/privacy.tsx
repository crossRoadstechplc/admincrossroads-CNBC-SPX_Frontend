import type { Metadata } from 'expo-router/server';

import { ContactEmail, LegalPage, List, P, Section, TextLink } from '@/components/legal';
import { pageMeta } from '@/components/seo/meta';
import { LEGAL_NAME } from '@/constants/legal';
import { APP_NAME } from '@/constants/theme';

export function generateMetadata(): Metadata {
  return pageMeta({
    title: 'Privacy policy',
    description: `What ${APP_NAME} knows about you, why, who else receives it, and how to have it deleted.`,
    path: '/privacy',
  });
}

// Every statement here describes what the code and our hosting really do. Change both together.
export default function PrivacyScreen() {
  return (
    <LegalPage title="Privacy policy" text="What we know about you, why, and what you can ask us to do.">
      <Section title="Who we are">
        <P>
          {LEGAL_NAME} runs {APP_NAME}. This policy covers the {APP_NAME} website and the {APP_NAME} apps. You can write to us at{' '}
          <ContactEmail />.
        </P>
      </Section>

      <Section title="What we collect">
        <P>You can read and watch without an account. You need an account to like and comment.</P>
        <List>
          <>
            If you create an account with your email address, we keep your display name, your email address and your password. The
            password is stored only in a scrambled form (a hash) that we cannot read back.
          </>
          <>
            If you continue with Google, we receive your name, your email address, whether Google has confirmed that address, and
            your Google account ID. Your Google name becomes your display name. We also keep the type of browser you used with that
            login. We do not keep your profile picture or Google’s access keys, and we never see your Google password.
          </>
          <>
            When you use your account, we keep your likes, your comments, the comments you report and your reason, and the people you
            block.
          </>
          <>
            Shares and video views are only counted. We do not keep a record of who shared or watched what. To count a person only
            once, the server remembers a scrambled code for about 30 minutes, in memory only. The code is made from the network
            address or the account, and the type of browser. To limit abuse, we count how often an account has
            recently liked, commented, shared or reported.
          </>
          <>
            Your network (IP) address is used briefly, in memory, to limit abuse. Our own database does not store it. Our hosting
            companies may keep their own technical logs.
          </>
        </List>
      </Section>

      <Section title="What other people can see">
        <P>
          Your display name and your comments are public. Your email address is not shown to other visitors. The site’s
          administrators who manage accounts can see your name, email address and how you log in.
        </P>
      </Section>

      <Section title="What is stored on your device">
        <List>
          <>
            A login key keeps you logged in. It is kept in your browser, or in the protected storage of your phone if you use an app.
            It is removed when you log out, and it stops working after 30 days without use.
          </>
          <>A short-lived cookie and a temporary key are used to finish logging in with Google.</>
          <>
            On the website, a comment you have started is kept in the browser tab until you send it, clear it or close the tab.
          </>
        </List>
        <P>We do not use advertising or analytics trackers of our own. YouTube may use its own cookies, as explained below.</P>
      </Section>

      <Section title="How we use it">
        <P>
          We use this information to run accounts, show comments, keep the service safe and answer your requests. We do not sell
          personal data, and we do not use it for advertising.
        </P>
      </Section>

      <Section title="YouTube">
        <P>
          {APP_NAME} uses YouTube API Services. YouTube videos play in YouTube’s own player, from its privacy-enhanced address
          (youtube-nocookie.com), and the pictures of those videos come from YouTube. The featured video on the homepage can start by
          itself, without sound, and also loads a part of the player from youtube.com.
        </P>
        <P>
          This means that YouTube, which belongs to Google, receives information such as your IP address. It may also use cookies or
          similar storage, particularly when a video plays.
        </P>
        <P>Some pictures with articles may come from other websites. Those websites then receive your IP address too.</P>
        <P>
          Read the <TextLink href="https://www.youtube.com/t/terms">YouTube Terms of Service</TextLink> and the{' '}
          <TextLink href="https://policies.google.com/privacy">Google Privacy Policy</TextLink>.
        </P>
      </Section>

      <Section title="Approval by the owner of the YouTube channel">
        <P>
          This part is only for the owner of the YouTube channel CNBC Africa - SPX. The owner may let us read the captions of the
          channel’s videos through the YouTube API.
        </P>
        <P>
          Google’s permission screen says more than we need: it covers managing the YouTube account. We use the permission only to
          check which channel approved, and to read the captions of its videos. We never post, change or delete anything on YouTube.
        </P>
        <P>We store:</P>
        <List>
          <>the channel’s name and ID;</>
          <>an access key, which is encrypted;</>
          <>the caption text that an editor chooses to save as a transcript, which is then published with the video.</>
        </List>
        <P>
          We share this with nobody else, except that published transcripts are public and the company that hosts our database stores
          the data.
        </P>
        <P>
          The owner can withdraw the approval at any time in the{' '}
          <TextLink href="https://myaccount.google.com/permissions">Google Account permissions</TextLink>, or by writing to{' '}
          <ContactEmail />. We then delete the stored key and, if asked, the caption text, within 7 days.
        </P>
        <P>
          Our use of information received from Google APIs follows the{' '}
          <TextLink href="https://developers.google.com/terms/api-services-user-data-policy">
            Google API Services User Data Policy
          </TextLink>
          , including the Limited Use requirements.
        </P>
      </Section>

      <Section title="Companies that help us">
        <List>
          <>Vercel hosts the website.</>
          <>Render hosts our server, in the United States.</>
          <>Neon hosts our database, in the United States.</>
          <>Google and YouTube provide Google login and videos.</>
        </List>
        <P>
          Your data is therefore processed in the United States. We may also share data when the law requires it.
        </P>
      </Section>

      <Section title="Keeping and deleting your data">
        <P>We keep your data while your account exists.</P>
        <P>
          To delete your account, or to see or correct your data, write to <ContactEmail /> from the email address of your account.
          Deleting removes the account and its likes, comments, reports and blocks. Backups at our hosting companies may keep copies
          for a limited time.
        </P>
      </Section>

      <Section title="Children">
        <P>
          {APP_NAME} is not meant for children under 13. If a child has given us personal data, write to <ContactEmail /> and ask us
          to delete it.
        </P>
      </Section>

      <Section title="Changes to this policy">
        <P>
          When we change this policy, we put a new date on this page. For important changes, we also place a notice on the site.
        </P>
      </Section>
    </LegalPage>
  );
}
